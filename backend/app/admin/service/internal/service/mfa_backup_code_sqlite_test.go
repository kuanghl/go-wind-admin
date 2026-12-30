package service

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/pquerna/otp/totp"
	"github.com/redis/go-redis/v9"
	"github.com/stretchr/testify/require"
	"github.com/tx7do/go-crud/viewer"
	"github.com/tx7do/go-utils/password"
	"github.com/tx7do/go-utils/trans"
	bLogger "github.com/tx7do/kratos-bootstrap/logger"

	conf "github.com/tx7do/kratos-bootstrap/api/gen/go/conf/v1"

	authenticationV1 "go-wind-admin/api/gen/go/authentication/service/v1"
	identityV1 "go-wind-admin/api/gen/go/identity/service/v1"
	"go-wind-admin/app/admin/service/internal/data"
	"go-wind-admin/app/admin/service/internal/data/enttest"
	"go-wind-admin/pkg/middleware/auth"
)

// newMfaBackupServiceForTest 装配 SQLite + miniredis 的 MfaService（真实 repo/cache/crypto）。
func newMfaBackupServiceForTest(t *testing.T) (*MfaService, *data.UserMfaBackupCodeRepo, password.Crypto, *data.MfaChallengeCache) {
	t.Helper()
	mr := miniredis.RunT(t)
	rdb := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	t.Cleanup(func() { _ = rdb.Close() })

	entClient := enttest.NewEntClientForTest(t)
	factorRepo := data.NewUserMfaFactorRepoForTest(entClient)
	backupRepo := data.NewUserMfaBackupCodeRepoForTest(entClient)
	cache := data.NewMfaChallengeCacheForTest(rdb)
	userTokenCache := data.NewUserTokenCacheForTest(rdb)
	authenticator, err := data.NewAuthenticatorForTest(
		&conf.Authentication_Jwt{Method: "HS256", Key: "mfa-backup-sqlite-test-secret-key-0123456789abcdef"},
		userTokenCache,
	)
	require.NoError(t, err)

	passwordCrypto := password.NewBCryptCrypto(4)
	svc := &MfaService{
		log:               bLogger.NewHelper(bLogger.NopLogger()),
		mfaFactorRepo:     factorRepo,
		backupCodeRepo:    backupRepo,
		mfaChallengeCache: cache,
		authenticator:     authenticator,
		rateLimiter:       data.NewLoginRateLimiterForTest(rdb),
		passwordCrypto:    passwordCrypto,
	}
	return svc, backupRepo, passwordCrypto, cache
}

// TestMfaBackupCodeEnrollManageAndLoginSqlite 端到端验证备用码的生成、绑定落库、
// TOTP step-up 重新生成、登录挑战备用码消费与一次性语义。
func TestMfaBackupCodeEnrollManageAndLoginSqlite(t *testing.T) {
	svc, backupRepo, passwordCrypto, cache := newMfaBackupServiceForTest(t)

	payload := &authenticationV1.UserTokenPayload{
		UserId:   10,
		TenantId: trans.Ptr(int64(1)),
		Username: trans.Ptr("mfa-backup-user"),
	}
	ctx := auth.NewContext(enttest.NewSystemContext(context.Background()), payload)

	// 1. 发起绑定：返回 TOTP 密钥 + 8 个明文备用码，数据库尚未落库
	startResp, err := svc.StartEnrollMethod(ctx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err)
	secret := startResp.GetTotp().GetSecret()
	require.NotEmpty(t, secret)
	enrollCodes := startResp.GetBackupCodes()
	require.Len(t, enrollCodes, mfaBackupCodeDefaultCount)

	remaining, _, err := backupRepo.ListStatus(ctx, 1, 10)
	require.NoError(t, err)
	require.Zero(t, remaining, "确认绑定前备用码不应落库")

	// 2. 确认绑定：因子与备用码哈希同一事务落库
	confirmCode, err := totp.GenerateCode(secret, time.Now())
	require.NoError(t, err)
	confirmResp, err := svc.ConfirmEnrollMethod(ctx, &authenticationV1.ConfirmEnrollMethodRequest{
		Method:      authenticationV1.MFAMethod_TOTP,
		OperationId: startResp.GetOperationId(),
		Credential:  &authenticationV1.ConfirmEnrollMethodRequest_TotpCode{TotpCode: confirmCode},
	})
	require.NoError(t, err)
	require.True(t, confirmResp.GetSuccess())

	listResp, err := svc.ListBackupCodes(ctx, &authenticationV1.ListBackupCodesRequest{})
	require.NoError(t, err)
	require.Equal(t, int32(mfaBackupCodeDefaultCount), listResp.GetRemaining())
	require.NotNil(t, listResp.GetGeneratedAt())

	// 3. TOTP step-up 重新生成备用码：空码/错码拒绝，正确码替换旧码并返回新码
	_, err = svc.GenerateBackupCodes(ctx, &authenticationV1.GenerateBackupCodesRequest{})
	require.Error(t, err, "缺少当前 TOTP 码应拒绝重新生成")

	wrongCode, err := totp.GenerateCode(secret, time.Now().Add(-2*time.Minute))
	require.NoError(t, err)
	_, err = svc.GenerateBackupCodes(ctx, &authenticationV1.GenerateBackupCodesRequest{TotpCode: wrongCode})
	require.Error(t, err, "错误 TOTP 码应拒绝重新生成")

	stepUpCode, err := totp.GenerateCode(secret, time.Now())
	require.NoError(t, err)
	genResp, err := svc.GenerateBackupCodes(ctx, &authenticationV1.GenerateBackupCodesRequest{
		Count:    trans.Ptr(int32(mfaBackupCodeDefaultCount)),
		TotpCode: stepUpCode,
	})
	require.NoError(t, err)
	newCodes := genResp.GetCodes()
	require.Len(t, newCodes, mfaBackupCodeDefaultCount)

	listResp, err = svc.ListBackupCodes(ctx, &authenticationV1.ListBackupCodesRequest{})
	require.NoError(t, err)
	require.Equal(t, int32(mfaBackupCodeDefaultCount), listResp.GetRemaining())

	oldMatched, _, err := backupRepo.FindValidCode(ctx, 1, 10, func(hash string) (bool, error) {
		return passwordCrypto.Verify(normalizeBackupCode(enrollCodes[0]), hash)
	})
	require.NoError(t, err)
	require.Zero(t, oldMatched, "重新生成后旧备用码应失效")

	newMatched, _, err := backupRepo.FindValidCode(ctx, 1, 10, func(hash string) (bool, error) {
		return passwordCrypto.Verify(normalizeBackupCode(newCodes[0]), hash)
	})
	require.NoError(t, err)
	require.NotZero(t, newMatched, "新备用码应可匹配")

	_, err = svc.GenerateBackupCodes(ctx, &authenticationV1.GenerateBackupCodesRequest{TotpCode: stepUpCode})
	require.Error(t, err, "同码重放应被拒绝")

	// 4. 登录挑战使用备用码：通过签发令牌，备用码一次性消费
	opId, err := cache.SetLoginChallenge(ctx, payload, authenticationV1.ClientType_admin)
	require.NoError(t, err)
	loginResp, err := svc.VerifyMFAChallenge(ctx, &authenticationV1.VerifyMFAChallengeRequest{
		OperationId: opId,
		Response:    &authenticationV1.VerifyMFAChallengeRequest_BackupCode{BackupCode: newCodes[0]},
	})
	require.NoError(t, err)
	require.NotEmpty(t, loginResp.GetAccessToken(), "备用码验证通过应签发访问令牌")
	require.Greater(t, loginResp.GetExpiresIn(), int64(0))

	listResp, err = svc.ListBackupCodes(ctx, &authenticationV1.ListBackupCodesRequest{})
	require.NoError(t, err)
	require.Equal(t, int32(mfaBackupCodeDefaultCount-1), listResp.GetRemaining(), "消费一个备用码后剩余数量应减一")

	// 已消耗挑战不可重试
	_, err = svc.VerifyMFAChallenge(ctx, &authenticationV1.VerifyMFAChallengeRequest{
		OperationId: opId,
		Response:    &authenticationV1.VerifyMFAChallengeRequest_BackupCode{BackupCode: newCodes[1]},
	})
	require.Error(t, err, "已消耗的登录挑战应拒绝")

	// 已消耗备用码在新挑战中不可再次使用
	opId2, err := cache.SetLoginChallenge(ctx, payload, authenticationV1.ClientType_admin)
	require.NoError(t, err)
	_, err = svc.VerifyMFAChallenge(ctx, &authenticationV1.VerifyMFAChallengeRequest{
		OperationId: opId2,
		Response:    &authenticationV1.VerifyMFAChallengeRequest_BackupCode{BackupCode: newCodes[0]},
	})
	require.Error(t, err, "已使用的备用码不可重复登录")

	// 输入归一化：小写、去连字符的备用码仍可识别
	opId3, err := cache.SetLoginChallenge(ctx, payload, authenticationV1.ClientType_admin)
	require.NoError(t, err)
	compact := strings.ToLower(strings.ReplaceAll(newCodes[1], "-", ""))
	loginResp2, err := svc.VerifyMFAChallenge(ctx, &authenticationV1.VerifyMFAChallengeRequest{
		OperationId: opId3,
		Response:    &authenticationV1.VerifyMFAChallengeRequest_BackupCode{BackupCode: compact},
	})
	require.NoError(t, err)
	require.NotEmpty(t, loginResp2.GetAccessToken(), "归一化后的备用码应可登录")

	listResp, err = svc.ListBackupCodes(ctx, &authenticationV1.ListBackupCodesRequest{})
	require.NoError(t, err)
	require.Equal(t, int32(mfaBackupCodeDefaultCount-2), listResp.GetRemaining())
}

// TestMfaEnrollAbandonRetryAndRebindSqlite 验证实际使用场景：
// 发起绑定后未确认就退出，再次点击应立即重建挑战且旧 operation_id 失效；
// 绑定成功后立即解绑，也可立即重新绑定（不再有时间冷却残留）。
func TestMfaEnrollAbandonRetryAndRebindSqlite(t *testing.T) {
	svc, _, _, _ := newMfaBackupServiceForTest(t)

	payload := &authenticationV1.UserTokenPayload{
		UserId:   11,
		TenantId: trans.Ptr(int64(1)),
		Username: trans.Ptr("mfa-abandon-user"),
	}
	ctx := auth.NewContext(enttest.NewSystemContext(context.Background()), payload)

	// 1. 首次发起后未确认（模拟关闭弹窗/退出），立即再次发起应成功且不复用旧挑战
	firstResp, err := svc.StartEnrollMethod(ctx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err)
	secondResp, err := svc.StartEnrollMethod(ctx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err, "未确认退出后再次发起不应被冷却拦截")
	require.NotEqual(t, firstResp.GetOperationId(), secondResp.GetOperationId())

	// 2. 旧 operation_id 立即作废，不能再用旧二维码完成确认
	oldCode, err := totp.GenerateCode(firstResp.GetTotp().GetSecret(), time.Now())
	require.NoError(t, err)
	_, err = svc.ConfirmEnrollMethod(ctx, &authenticationV1.ConfirmEnrollMethodRequest{
		Method:      authenticationV1.MFAMethod_TOTP,
		OperationId: firstResp.GetOperationId(),
		Credential:  &authenticationV1.ConfirmEnrollMethodRequest_TotpCode{TotpCode: oldCode},
	})
	require.Error(t, err, "重新发起后旧 operation_id 应立即失效")

	// 3. 新挑战可正常确认绑定
	newCode, err := totp.GenerateCode(secondResp.GetTotp().GetSecret(), time.Now())
	require.NoError(t, err)
	confirmResp, err := svc.ConfirmEnrollMethod(ctx, &authenticationV1.ConfirmEnrollMethodRequest{
		Method:      authenticationV1.MFAMethod_TOTP,
		OperationId: secondResp.GetOperationId(),
		Credential:  &authenticationV1.ConfirmEnrollMethodRequest_TotpCode{TotpCode: newCode},
	})
	require.NoError(t, err)
	require.True(t, confirmResp.GetSuccess())
	require.NotEmpty(t, confirmResp.GetCredentialId())

	// 4. 已绑定状态才阻挡再次绑定
	_, err = svc.StartEnrollMethod(ctx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.True(t, authenticationV1.IsBadRequest(err), "已绑定状态应阻挡再次发起: %v", err)

	// 5. 立即解绑后再次绑定应成功
	_, err = svc.DisableMFA(ctx, &authenticationV1.DisableMFARequest{
		CredentialId: trans.Ptr(confirmResp.GetCredentialId()),
		Method:       trans.Ptr(authenticationV1.MFAMethod_TOTP),
		Verifier:     &authenticationV1.DisableMFARequest_TotpCode{TotpCode: newCode},
	})
	require.NoError(t, err)

	rebindResp, err := svc.StartEnrollMethod(ctx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err, "解绑后应立即允许重新绑定")
	require.NotEmpty(t, rebindResp.GetOperationId())
}

// TestMfaAdminResetAllowsImmediateRebindSqlite 验证平台管理员救援重置后，
// 目标用户可立即重新发起绑定。
func TestMfaAdminResetAllowsImmediateRebindSqlite(t *testing.T) {
	svc, _, _, _ := newMfaBackupServiceForTest(t)

	targetPayload := &authenticationV1.UserTokenPayload{
		UserId:   21,
		TenantId: trans.Ptr(int64(1)),
		Username: trans.Ptr("mfa-reset-target"),
	}
	targetCtx := auth.NewContext(enttest.NewSystemContext(context.Background()), targetPayload)

	startResp, err := svc.StartEnrollMethod(targetCtx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err)
	secret := startResp.GetTotp().GetSecret()
	code, err := totp.GenerateCode(secret, time.Now())
	require.NoError(t, err)
	confirmResp, err := svc.ConfirmEnrollMethod(targetCtx, &authenticationV1.ConfirmEnrollMethodRequest{
		Method:      authenticationV1.MFAMethod_TOTP,
		OperationId: startResp.GetOperationId(),
		Credential:  &authenticationV1.ConfirmEnrollMethodRequest_TotpCode{TotpCode: code},
	})
	require.NoError(t, err)
	require.True(t, confirmResp.GetSuccess())

	adminPayload := &authenticationV1.UserTokenPayload{
		UserId:          1,
		TenantId:        trans.Ptr(int64(0)),
		IsPlatformAdmin: trans.Ptr(true),
	}
	adminCtx := auth.NewContext(enttest.NewSystemContext(context.Background()), adminPayload)
	_, err = svc.DisableMFA(adminCtx, &authenticationV1.DisableMFARequest{
		UserId: trans.Ptr(int64(21)),
		Method: trans.Ptr(authenticationV1.MFAMethod_TOTP),
		Reason: trans.Ptr("user lost authenticator"),
	})
	require.NoError(t, err)

	startResp2, err := svc.StartEnrollMethod(targetCtx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err, "管理员救援重置后目标用户应立即允许重新绑定")
	require.NotEmpty(t, startResp2.GetOperationId())
}

// TestMfaEnrollRetryAfterStartFailureSqlite 验证发起注册中途失败后可直接重试。
func TestMfaEnrollRetryAfterStartFailureSqlite(t *testing.T) {
	svc, _, passwordCrypto, _ := newMfaBackupServiceForTest(t)

	payload := &authenticationV1.UserTokenPayload{
		UserId:   31,
		TenantId: trans.Ptr(int64(1)),
		Username: trans.Ptr("mfa-start-fail-user"),
	}
	ctx := auth.NewContext(enttest.NewSystemContext(context.Background()), payload)

	// 没有密码加密器导致备用码哈希阶段失败
	svc.passwordCrypto = nil
	_, err := svc.StartEnrollMethod(ctx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.Error(t, err)

	svc.passwordCrypto = passwordCrypto
	startResp, err := svc.StartEnrollMethod(ctx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err, "发起失败后应可直接重试")
	require.NotEmpty(t, startResp.GetOperationId())
}

// TestMfaPersonalScopeIgnoresImpersonationAndUsesUsername 验证两个实际问题：
//  1. 平台管理员在代租户（X-Tenant-Id）视角下绑定 MFA，因子仍归属用户真实租户，
//     退出代租户/重新进入个人中心后状态不丢失；
//  2. TOTP 认证器账户名使用用户名，而不是 uid:<id>。
func TestMfaPersonalScopeIgnoresImpersonationAndUsesUsername(t *testing.T) {
	svc, backupRepo, _, cache := newMfaBackupServiceForTest(t)
	svc.userRepo = &authSvcUserRepoStub{
		usersByID: map[int64]*identityV1.User{
			1: {
				Id:       trans.Ptr(int64(1)),
				TenantId: trans.Ptr(int64(0)),
				Username: trans.Ptr("admin"),
			},
		},
	}

	// 平台管理员在代租户 1 视角下操作：operator/viewer 的生效租户均为 1
	impersonatedPayload := &authenticationV1.UserTokenPayload{
		UserId:          1,
		TenantId:        trans.Ptr(int64(1)),
		Username:        trans.Ptr("admin"),
		IsPlatformAdmin: trans.Ptr(true),
	}
	impersonatedCtx := viewer.WithContext(
		context.Background(),
		viewer.NewUserContext(1, 1, 0, "", nil),
	)
	impersonatedCtx = auth.NewContext(impersonatedCtx, impersonatedPayload)

	startResp, err := svc.StartEnrollMethod(impersonatedCtx, &authenticationV1.StartEnrollMethodRequest{
		Method: authenticationV1.MFAMethod_TOTP,
	})
	require.NoError(t, err)
	otpAuthURL := startResp.GetTotp().GetOtpAuthUrl()
	require.Contains(t, otpAuthURL, "admin", "认证器账户名应包含用户名")
	require.NotContains(t, otpAuthURL, "uid%3A1", "认证器账户名不应再显示 uid:1")
	require.NotContains(t, otpAuthURL, "uid:1", "认证器账户名不应再显示 uid:1")

	secret := startResp.GetTotp().GetSecret()
	code, err := totp.GenerateCode(secret, time.Now())
	require.NoError(t, err)
	confirmResp, err := svc.ConfirmEnrollMethod(impersonatedCtx, &authenticationV1.ConfirmEnrollMethodRequest{
		Method:      authenticationV1.MFAMethod_TOTP,
		OperationId: startResp.GetOperationId(),
		Credential:  &authenticationV1.ConfirmEnrollMethodRequest_TotpCode{TotpCode: code},
	})
	require.NoError(t, err)
	require.True(t, confirmResp.GetSuccess())

	// 退出代租户/重新登录后回到平台全域（真实租户 0）：绑定状态仍应可见
	platformPayload := &authenticationV1.UserTokenPayload{
		UserId:          1,
		TenantId:        trans.Ptr(int64(0)),
		Username:        trans.Ptr("admin"),
		IsPlatformAdmin: trans.Ptr(true),
	}
	platformCtx := viewer.WithContext(
		context.Background(),
		viewer.NewUserContext(1, 0, 0, "", nil),
	)
	platformCtx = auth.NewContext(platformCtx, platformPayload)

	status, err := svc.GetMFAStatus(platformCtx, &authenticationV1.GetMFAStatusRequest{})
	require.NoError(t, err)
	require.True(t, status.GetEnabled(), "重新进入个人中心后 MFA 绑定状态不应丢失")
	require.Len(t, status.GetEnrolled(), 1)
	require.Equal(t, authenticationV1.MFAMethod_TOTP, status.GetEnrolled()[0].GetMethod())
	require.True(t, status.GetEnrolled()[0].GetEnabled())

	listResp, err := svc.ListBackupCodes(platformCtx, &authenticationV1.ListBackupCodesRequest{})
	require.NoError(t, err)
	require.Equal(t, int32(mfaBackupCodeDefaultCount), listResp.GetRemaining())

	// 因子与备用码应落在用户真实租户 0，而不是代租户 1
	sysCtx := enttest.NewSystemContext(context.Background())
	remaining, _, err := backupRepo.ListStatus(sysCtx, 0, 1)
	require.NoError(t, err)
	require.Equal(t, mfaBackupCodeDefaultCount, remaining, "备用码应随因子归属真实租户")
	remaining, _, err = backupRepo.ListStatus(sysCtx, 1, 1)
	require.NoError(t, err)
	require.Zero(t, remaining, "代租户下不应残留因子/备用码")

	// 登录 MFA 闸门/挑战按用户真实租户（0）读取因子：真实签名挑战应能用备用码通过
	svc.userRepo = nil // 避免测试桩未实现 Update 被 last_login 记录调用
	loginOpId, err := cache.SetLoginChallenge(context.Background(), platformPayload, authenticationV1.ClientType_admin)
	require.NoError(t, err)
	loginResp, err := svc.VerifyMFAChallenge(platformCtx, &authenticationV1.VerifyMFAChallengeRequest{
		OperationId: loginOpId,
		Response:    &authenticationV1.VerifyMFAChallengeRequest_BackupCode{BackupCode: startResp.GetBackupCodes()[0]},
	})
	require.NoError(t, err, "真实租户下的因子应可通过登录 MFA 挑战")
	require.NotEmpty(t, loginResp.GetAccessToken())
}
