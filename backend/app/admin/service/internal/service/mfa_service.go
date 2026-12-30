package service

import (
	"bytes"
	"context"
	cryptoRand "crypto/rand"
	"encoding/base64"
	"fmt"
	"image/png"
	"strconv"
	"strings"
	"time"

	"github.com/tx7do/kratos-bootstrap/bootstrap"
	bLogger "github.com/tx7do/kratos-bootstrap/logger"
	"google.golang.org/protobuf/types/known/emptypb"
	"google.golang.org/protobuf/types/known/timestamppb"

	ktransport "github.com/go-kratos/kratos/v2/transport"
	khttp "github.com/go-kratos/kratos/v2/transport/http"
	"go-wind-admin/app/admin/service/internal/data"
	"go-wind-admin/app/admin/service/internal/data/ent/privacy"
	"go-wind-admin/app/admin/service/internal/data/ent/usermfafactor"

	"github.com/tx7do/go-utils/netutil"
	"github.com/tx7do/go-utils/password"
	"go-wind-admin/pkg/middleware/auth"

	"github.com/tx7do/go-crud/viewer"

	"github.com/pquerna/otp"
	otpTotp "github.com/pquerna/otp/totp"

	authenticationV1 "go-wind-admin/api/gen/go/authentication/service/v1"
	identityV1 "go-wind-admin/api/gen/go/identity/service/v1"
)

const (
	// mfaTotpIssuer TOTP otpauth URI 中的发行方标识（认证器 App 内展示归属）。
	mfaTotpIssuer = "GoWindAdmin"
	// mfaTotpSkew 允许的时间窗口偏移（±1 个 30s 周期），防客户端/服务端时钟小幅漂移。
	mfaTotpSkew = 1
	// mfaBackupCodeDefaultCount 绑定/重新生成时默认下发的备用码数量。
	mfaBackupCodeDefaultCount = 8
	// mfaBackupCodeMaxCount 单次允许生成的备用码上限。
	mfaBackupCodeMaxCount = 20
	// mfaBackupCodeCharset 备用码字符集（去掉易混淆的 0/O/1/I）。
	mfaBackupCodeCharset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
)

// MfaService 实现 adminV1.MfaServiceHTTPServer。
//
// 仅实现 TOTP 与一次性备用恢复码：
//   - 管理面（GetMFAStatus/ListEnrolledMethods/StartEnrollMethod/ConfirmEnrollMethod/DisableMFA/RevokeMFADevice/
//     GenerateBackupCodes/ListBackupCodes）需登录态，operator 从 auth.FromContext(ctx) 取得，强制只能操作本人因子。
//   - 登录挑战面（VerifyMFAChallenge）免鉴权，operation_id 由登录流程签发并存入
//     MfaChallengeCache（含 UserTokenPayload + ClientType），支持 TOTP 或备用恢复码，验证通过后用 authenticator 签发真 token。
//
// 非 TOTP 方法、StartMFAChallenge 等未实现 RPC 仍返回 UNIMPLEMENTED。
type MfaService struct {
	log *bLogger.Helper

	mfaFactorRepo     *data.UserMfaFactorRepo
	backupCodeRepo    *data.UserMfaBackupCodeRepo
	mfaChallengeCache *data.MfaChallengeCache
	authenticator     *data.Authenticator
	rateLimiter       *data.LoginRateLimiter
	userRepo          data.UserRepo
	passwordCrypto    password.Crypto
}

func NewMfaService(
	ctx *bootstrap.Context,
	mfaFactorRepo *data.UserMfaFactorRepo,
	backupCodeRepo *data.UserMfaBackupCodeRepo,
	mfaChallengeCache *data.MfaChallengeCache,
	authenticator *data.Authenticator,
	rateLimiter *data.LoginRateLimiter,
	userRepo data.UserRepo,
	passwordCrypto password.Crypto,
) *MfaService {
	return &MfaService{
		log:               ctx.NewLoggerHelper("mfa/service/admin-service"),
		mfaFactorRepo:     mfaFactorRepo,
		backupCodeRepo:    backupCodeRepo,
		mfaChallengeCache: mfaChallengeCache,
		authenticator:     authenticator,
		rateLimiter:       rateLimiter,
		userRepo:          userRepo,
		passwordCrypto:    passwordCrypto,
	}
}

// normalizeBackupCode 统一备用码输入格式：去空格/连字符、转大写，8 位时补回 XXXX-XXXX。
func normalizeBackupCode(code string) string {
	raw := strings.ToUpper(strings.TrimSpace(code))
	var b strings.Builder
	for _, r := range raw {
		if (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		}
	}
	compact := b.String()
	if len(compact) == 8 {
		return compact[:4] + "-" + compact[4:]
	}
	return raw
}

func generateBackupCodes(count int) ([]string, error) {
	codes := make([]string, 0, count)
	seen := make(map[string]struct{}, count)
	for len(codes) < count {
		buf := make([]byte, 8)
		if _, err := cryptoRand.Read(buf); err != nil {
			return nil, fmt.Errorf("generate backup code random failed: %w", err)
		}
		chars := make([]byte, 8)
		for i, b := range buf {
			chars[i] = mfaBackupCodeCharset[int(b)%len(mfaBackupCodeCharset)]
		}
		code := string(chars[:4]) + "-" + string(chars[4:])
		if _, dup := seen[code]; dup {
			continue
		}
		seen[code] = struct{}{}
		codes = append(codes, code)
	}
	return codes, nil
}

func (s *MfaService) hashBackupCodes(codes []string) ([]string, error) {
	if s.passwordCrypto == nil {
		return nil, fmt.Errorf("password crypto not configured")
	}
	hashes := make([]string, 0, len(codes))
	for _, code := range codes {
		normalized := normalizeBackupCode(code)
		if normalized == "" {
			continue
		}
		hash, err := s.passwordCrypto.Encrypt(normalized)
		if err != nil {
			return nil, fmt.Errorf("hash backup code failed: %w", err)
		}
		hashes = append(hashes, hash)
	}
	return hashes, nil
}

// recordMfaChallengeFailure 记录一次 MFA 挑战失败并返回对调用方统一的错误。
func (s *MfaService) recordMfaChallengeFailure(
	ctx context.Context,
	opId string,
	payload *authenticationV1.UserTokenPayload,
	kind string,
) error {
	exceeded := s.mfaChallengeCache.RecordLoginFailure(ctx, opId)
	if s.rateLimiter != nil {
		if _, _, _, cerr := s.rateLimiter.CheckAndIncr(ctx, netutil.ClientIPFromContext(ctx), payload.GetUsername()); cerr != nil {
			s.log.Errorf(ctx, "mfa rate limiter incr failed: %s", cerr.Error())
		}
	}
	if exceeded {
		return authenticationV1.ErrorForbidden("too many invalid mfa attempts, please login again")
	}
	s.log.Warnf(ctx, "invalid mfa %s code uid=%d", kind, payload.GetUserId())
	return authenticationV1.ErrorForbidden("invalid mfa code")
}

// mfaActorScope 个人 MFA 操作的真实用户归属与数据面上下文。
// 代租户（X-Tenant-Id）会覆盖 operator/viewer 的 TenantId；MFA 因子属于用户个人安全凭证，
// 必须绑定到用户真实所属租户，否则登录 MFA 闸门（按用户真实租户查）与重进个人中心都会读不到。
type mfaActorScope struct {
	ctx      context.Context
	tenantID int64
	userID   int64
	username string
}

// resolveOwnMFAScope 解析当前登录用户的真实归属（用户记录按 id 查，系统 viewer 仅解除代租户过滤）。
func (s *MfaService) resolveOwnMFAScope(ctx context.Context, operator *authenticationV1.UserTokenPayload) (*mfaActorScope, error) {
	scope := &mfaActorScope{
		ctx:      viewer.WithSystemContext(ctx),
		tenantID: operator.GetTenantId(),
		userID:   operator.GetUserId(),
		username: strings.TrimSpace(operator.GetUsername()),
	}
	if s.userRepo == nil {
		return scope, nil
	}
	user, err := s.userRepo.Get(scope.ctx, &identityV1.GetUserRequest{
		QueryBy: &identityV1.GetUserRequest_Id{Id: scope.userID},
	})
	if err != nil || user == nil {
		s.log.Errorf(ctx, "resolve mfa user identity failed uid=%d: %v", scope.userID, err)
		return nil, authenticationV1.ErrorInternalServerError("resolve user identity failed")
	}
	scope.tenantID = user.GetTenantId()
	if username := strings.TrimSpace(user.GetUsername()); username != "" {
		scope.username = username
	}
	return scope, nil
}

// mfaAccountName TOTP 在认证器 App 中展示的账户名，优先使用用户名（无用户名时退回 uid）。
func (s *MfaService) mfaAccountName(scope *mfaActorScope) string {
	if scope.username != "" {
		return scope.username
	}
	return fmt.Sprintf("uid:%d", scope.userID)
}

// GetMFAStatus 查询当前登录用户 MFA 总览。
func (s *MfaService) GetMFAStatus(ctx context.Context, _ *authenticationV1.GetMFAStatusRequest) (*authenticationV1.GetMFAStatusResponse, error) {
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}
	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}
	infos, err := s.mfaFactorRepo.ListByUser(scope.ctx, scope.tenantID, scope.userID)
	if err != nil {
		return nil, authenticationV1.ErrorInternalServerError("query mfa status failed")
	}
	hasTotp := false
	for _, i := range infos {
		if i.Method == authenticationV1.MFAMethod_TOTP && i.Enabled {
			hasTotp = true
			break
		}
	}
	resp := &authenticationV1.GetMFAStatusResponse{
		Enabled:     hasTotp,
		Enforcement: authenticationV1.MFAEnforcement_MFA_NOT_REQUIRED,
	}
	if hasTotp {
		resp.Enforcement = authenticationV1.MFAEnforcement_MFA_REQUIRED
		resp.Enrolled = buildEnrolledProto(infos)
	}
	return resp, nil
}

// ListEnrolledMethods 列出当前登录用户的 MFA 因子（不含 secret）。
func (s *MfaService) ListEnrolledMethods(ctx context.Context, _ *authenticationV1.ListEnrolledMethodsRequest) (*authenticationV1.ListEnrolledMethodsResponse, error) {
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}
	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}
	infos, err := s.mfaFactorRepo.ListByUser(scope.ctx, scope.tenantID, scope.userID)
	if err != nil {
		return nil, authenticationV1.ErrorInternalServerError("list mfa methods failed")
	}
	return &authenticationV1.ListEnrolledMethodsResponse{
		Items: buildEnrolledProto(infos),
	}, nil
}

// StartEnrollMethod 开始注册 MFA 方法。仅 TOTP 本轮实现。
func (s *MfaService) StartEnrollMethod(ctx context.Context, req *authenticationV1.StartEnrollMethodRequest) (*authenticationV1.StartEnrollMethodResponse, error) {
	if req.GetMethod() != authenticationV1.MFAMethod_TOTP {
		return nil, authenticationV1.ErrorBadRequest("only TOTP is supported")
	}
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}

	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}

	// 预检：只有已绑定（设置成功）状态才阻挡再次发起；重复点击未完成流程不留下任何阻挡。
	// (tenant,user,method) 唯一约束兜底，提前返回友好错误，避免 Confirm 阶段撞唯一索引报 500。
	// 重新绑定需先 DisableMFA 解绑。
	if has, herr := s.mfaFactorRepo.HasEnabledTotp(scope.ctx, scope.tenantID, scope.userID); herr != nil {
		return nil, authenticationV1.ErrorInternalServerError("check mfa status failed")
	} else if has {
		return nil, authenticationV1.ErrorBadRequest("totp already enrolled, disable it first")
	}

	// 不设置时间冷却：重复发起会覆盖同一用户上一份未确认的注册挑战（旧二维码立即失效），
	// 退出/失败后可立即重试；仅"已启用因子"状态阻挡再次绑定（见上方预检）。

	// 生成 TOTP key：issuer 标识发行方，account 使用用户名（无用户名时退回 uid）。
	key, err := otpTotp.Generate(otpTotp.GenerateOpts{
		Issuer:      mfaTotpIssuer,
		AccountName: s.mfaAccountName(scope),
	})
	if err != nil {
		s.log.Errorf(ctx, "generate totp key failed: %s", err.Error())
		return nil, authenticationV1.ErrorInternalServerError("generate totp key failed")
	}

	backupCodes, err := generateBackupCodes(mfaBackupCodeDefaultCount)
	if err != nil {
		s.log.Errorf(ctx, "generate backup codes failed: %s", err.Error())
		return nil, authenticationV1.ErrorInternalServerError("generate backup codes failed")
	}
	backupHashes, err := s.hashBackupCodes(backupCodes)
	if err != nil {
		s.log.Errorf(ctx, "hash backup codes failed: %s", err.Error())
		return nil, authenticationV1.ErrorInternalServerError("generate backup codes failed")
	}

	opId, err := s.mfaChallengeCache.SetEnrollChallenge(ctx, key.Secret(), backupHashes, scope.tenantID, scope.userID)
	if err != nil {
		s.log.Errorf(ctx, "set enroll challenge failed: %s", err.Error())
		return nil, authenticationV1.ErrorInternalServerError("start enroll failed")
	}

	qrUri, err := totpQrDataUri(key)
	if err != nil {
		s.mfaChallengeCache.DeleteEnrollChallenge(ctx, opId)
		s.log.Errorf(ctx, "encode totp qr failed: %s", err.Error())
		return nil, authenticationV1.ErrorInternalServerError("encode totp qr failed")
	}

	return &authenticationV1.StartEnrollMethodResponse{
		Result: &authenticationV1.StartEnrollMethodResponse_Totp{
			Totp: &authenticationV1.TOTPResult{
				Secret:        key.Secret(),
				OtpAuthUrl:    key.URL(),
				QrCodeDataUri: qrUri,
			},
		},
		OperationId: opId,
		ExpiresAt:   timestamppb.New(time.Now().Add(data.MfaChallengeTTL)),
		BackupCodes: backupCodes,
	}, nil
}

// ConfirmEnrollMethod 确认注册：校验首码通过则落库因子。
func (s *MfaService) ConfirmEnrollMethod(ctx context.Context, req *authenticationV1.ConfirmEnrollMethodRequest) (*authenticationV1.ConfirmEnrollMethodResponse, error) {
	if req.GetMethod() != authenticationV1.MFAMethod_TOTP {
		return nil, authenticationV1.ErrorBadRequest("only TOTP is supported")
	}
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}
	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}

	// 注册流程允许首码输错重试：peek 不消耗，落库成功才删（与登录挑战的
	// 取出即删不同——登录挑战失败必须作废防暴破，注册有登录态且首码空间同样 10^6，
	// 重试面由 operation TTL + 已绑定预检 + 唯一索引共同约束）
	enrollCtx, err := s.mfaChallengeCache.PeekEnrollChallenge(ctx, req.GetOperationId())
	if err != nil {
		return nil, authenticationV1.ErrorBadRequest("invalid or expired enroll operation")
	}
	// 防 operation_id 跨用户劫持：注册上下文绑定的人必须等于当前 operator（真实租户归属）
	if enrollCtx.TenantID != scope.tenantID || enrollCtx.UserID != scope.userID {
		return nil, authenticationV1.ErrorForbidden("enroll operation user mismatch")
	}

	// 校验首码：用默认 Validate（±1 窗口，等同 ValidateCustom 的默认参数语义）
	if !otpTotp.Validate(req.GetTotpCode(), enrollCtx.Secret) {
		return &authenticationV1.ConfirmEnrollMethodResponse{Success: false}, nil
	}

	factorId, err := s.mfaFactorRepo.CreateTotpFactorWithBackupCodes(
		scope.ctx,
		enrollCtx.TenantID,
		enrollCtx.UserID,
		enrollCtx.Secret,
		req.GetDisplay(),
		enrollCtx.BackupCodeHashes,
		time.Now(),
	)
	if err != nil {
		return nil, authenticationV1.ErrorInternalServerError("create mfa factor failed")
	}
	s.mfaChallengeCache.DeleteEnrollChallenge(ctx, req.GetOperationId())
	return &authenticationV1.ConfirmEnrollMethodResponse{
		Success:      true,
		CredentialId: fmt.Sprintf("%d", factorId),
	}, nil
}

// VerifyMFAChallenge 验证登录 MFA 挑战。通过则签发真 token 并返回 LoginResponse。
// 免鉴权：operation_id 由登录流程在密码校验通过、待二次验证阶段签发。
func (s *MfaService) VerifyMFAChallenge(ctx context.Context, req *authenticationV1.VerifyMFAChallengeRequest) (*authenticationV1.LoginResponse, error) {
	// 本接口在鉴权白名单内、无 auth 中间件注入 viewer，而 ent 隐私层
	// （TenantPrivacy mixin）要求 ViewerContext 存在——与登录流程的
	// resetContextForLogin 同款处理：Noop viewer + privacy.Allow。
	// 挑战上下文绑定的 userId/tenantId 来自密码校验通过后的 tokenPayload，
	// 越权面由 operation_id 单次有效 + 归属校验兜住。
	ctx = viewer.WithContext(ctx, viewer.NewNoopContext())
	ctx = privacy.DecisionContext(ctx, privacy.Allow)

	// Peek 不消耗：允许失败重试（上限见 RecordLoginFailure），通过或超限才 Consume
	challengeCtx, err := s.mfaChallengeCache.PeekLoginChallenge(ctx, req.GetOperationId())
	if err != nil {
		return nil, authenticationV1.ErrorBadRequest("invalid or expired mfa operation")
	}

	payload := challengeCtx.Payload
	if payload == nil {
		return nil, authenticationV1.ErrorInternalServerError("mfa challenge payload missing")
	}

	// 审计贯通：本接口请求体无 username（中间件解析不到），无论成功失败
	// 都通过响应头把挑战上下文中的用户名回传给登录审计中间件（兜底填充）。
	// 非 ASCII 用户名会构成非法 HTTP 头值（kratos 会丢弃整个响应头），过滤之。
	if tr, tok := ktransport.FromServerContext(ctx); tok {
		if htr, hok := tr.(*khttp.Transport); hok && isASCII(payload.GetUsername()) {
			htr.ReplyHeader().Set("X-Audit-Username", payload.GetUsername())
		}
	}
	uid := payload.GetUserId()
	tid := payload.GetTenantId()

	// 取该用户 ENABLED 的 TOTP 因子并解密 secret
	factorId, plainSecret, err := s.mfaFactorRepo.FindEnabledTotpForUser(ctx, tid, uid)
	if err != nil {
		// 因子缺失（如验证期间被解绑/被管理员重置）：作废挑战走重新登录
		s.log.Errorf(ctx, "find totp factor for login mfa failed uid=%d: %s", uid, err.Error())
		s.mfaChallengeCache.ConsumeLoginChallenge(ctx, req.GetOperationId())
		return nil, authenticationV1.ErrorForbidden("mfa verification failed")
	}

	// 支持 TOTP 动态码或一次性备用恢复码；两者都走同一个 operation_id 挑战与限流语义。
	backupCode := normalizeBackupCode(req.GetBackupCode())
	isBackupCode := backupCode != ""
	var matchedBackupCodeID int64
	if isBackupCode {
		if s.backupCodeRepo == nil || s.passwordCrypto == nil {
			s.log.Errorf(ctx, "mfa backup code repository/crypto not configured uid=%d", uid)
			return nil, authenticationV1.ErrorInternalServerError("mfa backup code unavailable")
		}
		matched, _, berr := s.backupCodeRepo.FindValidCode(ctx, tid, uid, func(hash string) (bool, error) {
			return s.passwordCrypto.Verify(backupCode, hash)
		})
		if berr != nil {
			s.log.Errorf(ctx, "find/verify mfa backup code failed uid=%d: %s", uid, berr.Error())
			return nil, authenticationV1.ErrorInternalServerError("verify mfa backup code failed")
		}
		if matched == 0 {
			return nil, s.recordMfaChallengeFailure(ctx, req.GetOperationId(), payload, "backup")
		}
		matchedBackupCodeID = matched
	} else {
		// 校验 TOTP 码：±1 窗口（防时钟漂移），默认周期 30s、6 位、SHA1。
		// digits/algorithm 用常量：totp.Generate 产出的 key 恒为 6 位 SHA1，这里与之对齐。
		ok, verr := otpTotp.ValidateCustom(strings.TrimSpace(req.GetTotpCode()), plainSecret, time.Now(), otpTotp.ValidateOpts{
			Period:    30,
			Skew:      mfaTotpSkew,
			Digits:    otp.DigitsSix,
			Algorithm: otp.AlgorithmSHA1,
		})
		if verr != nil || !ok {
			return nil, s.recordMfaChallengeFailure(ctx, req.GetOperationId(), payload, "totp")
		}
	}

	// 通过：原子消耗挑战做最终裁决（并发同 opId 仅先抢到者发 token，防双花），
	// 更新 last_used_at（best-effort）、清零限流，签发真 token
	if !s.mfaChallengeCache.TakeLoginChallengeAtomic(ctx, req.GetOperationId()) {
		return nil, authenticationV1.ErrorForbidden("mfa challenge already consumed")
	}

	if isBackupCode {
		consumed, cerr := s.backupCodeRepo.ConsumeCode(ctx, tid, uid, matchedBackupCodeID, time.Now())
		if cerr != nil {
			s.log.Errorf(ctx, "consume mfa backup code failed uid=%d: %s", uid, cerr.Error())
			return nil, authenticationV1.ErrorInternalServerError("consume mfa backup code failed")
		}
		if !consumed {
			return nil, authenticationV1.ErrorForbidden("mfa code already used")
		}
		s.log.Infof(ctx, "mfa backup recovery code consumed uid=%d", uid)
	} else {
		// P3 加固：同码重放防线——TOTP 在 ±skew 窗口内同一码值有效 ~90s，攻击者
		// 截获一次提交可在窗口内对多个 operation_id 重放同码。SETNX 记录
		// (uid, code)，已存在即拒绝。挑战消耗后码值不再可用，窗口期天然封死。
		if s.mfaChallengeCache != nil {
			if !s.mfaChallengeCache.TryAcquireUsedTotpCode(ctx, uid, strings.TrimSpace(req.GetTotpCode())) {
				return nil, authenticationV1.ErrorForbidden("mfa code already used")
			}
		}
	}

	// P3 加固：挑战通过后复核用户状态——密码验证到 TOTP 通过存在时间窗，
	// 冻结/禁用发生在窗口内时此轮登录不应签发令牌。
	if s.userRepo != nil {
		if u, uerr := s.userRepo.Get(ctx, &identityV1.GetUserRequest{
			QueryBy: &identityV1.GetUserRequest_Id{Id: uid},
		}); uerr == nil && u != nil && u.GetStatus() != identityV1.User_NORMAL {
			s.log.Warnf(ctx, "mfa challenge passed but user [%d] status is %s, denying token", uid, u.GetStatus().String())
			return nil, authenticationV1.ErrorForbidden("account is frozen")
		}
	}

	_ = s.mfaFactorRepo.UpdateLastUsed(ctx, tid, uid, factorId, time.Now())

	// 兑现登录 MFA 闸门的承诺："限流清零在 VerifyMFAChallenge 通过后"。
	// 不清零会导致绑定 MFA 的用户失败计数只增不减（密码错误与 MFA 登录成功
	// 都不 Reset），比未绑定用户更容易触发限流锁定。
	if s.rateLimiter != nil {
		s.rateLimiter.Reset(ctx, netutil.ClientIPFromContext(ctx), payload.GetUsername())
	}

	accessToken, refreshToken, err := s.authenticator.CreateUserToken(ctx, challengeCtx.ClientType, payload)
	if err != nil {
		return nil, err
	}

	// 记录会话元数据（在线会话列表展示用）；失败不阻断登录
	recordSessionMeta(ctx, s.log, s.authenticator, challengeCtx.ClientType, payload)

	// MFA 通过即登录成功，记录最后登录时间与 IP；失败不阻断登录
	recordUserLastLogin(ctx, s.log, s.userRepo, payload.GetUserId(), netutil.ClientIPFromContext(ctx))

	// refresh token 经 HttpOnly Cookie 下发，与 doGrantTypePassword 一致。
	// 此前本路径把 refresh token 放在响应体里返回（前端只认 Cookie，
	// MFA 用户会话的静默续期从未生效，且 token 暴露在 JS 可读面）。
	refreshExpiresIn := int64(s.authenticator.GetRefreshTokenExpires(challengeCtx.ClientType).Seconds())
	setRefreshCookies(ctx, refreshToken, refreshExpiresIn)

	return &authenticationV1.LoginResponse{
		TokenType:   authenticationV1.TokenType_bearer,
		AccessToken: accessToken,
		ExpiresIn:   int64(s.authenticator.GetAccessTokenExpires(challengeCtx.ClientType).Seconds()),
	}, nil
}

// GenerateBackupCodes 重新生成一次性备用恢复码（需当前有效 TOTP 码 step-up）。
// 明文只返回本次响应一次，数据库只保存 bcrypt 哈希；旧备用码整体作废。
func (s *MfaService) GenerateBackupCodes(ctx context.Context, req *authenticationV1.GenerateBackupCodesRequest) (*authenticationV1.GenerateBackupCodesResponse, error) {
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}
	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}
	uid := scope.userID
	factorID, plainSecret, err := s.mfaFactorRepo.FindEnabledTotpForUser(scope.ctx, scope.tenantID, scope.userID)
	if err != nil || factorID == 0 {
		return nil, authenticationV1.ErrorBadRequest("mfa is not enabled")
	}
	totpCode := strings.TrimSpace(req.GetTotpCode())
	if totpCode == "" {
		return nil, authenticationV1.ErrorBadRequest("current totp_code is required to generate backup codes")
	}
	ok, verr := otpTotp.ValidateCustom(totpCode, plainSecret, time.Now(), otpTotp.ValidateOpts{
		Period:    30,
		Skew:      mfaTotpSkew,
		Digits:    otp.DigitsSix,
		Algorithm: otp.AlgorithmSHA1,
	})
	if verr != nil || !ok {
		return nil, authenticationV1.ErrorForbidden("invalid mfa code")
	}
	if s.mfaChallengeCache != nil && !s.mfaChallengeCache.TryAcquireUsedTotpCode(ctx, uid, totpCode) {
		return nil, authenticationV1.ErrorForbidden("mfa code already used")
	}

	count := int(req.GetCount())
	if count == 0 {
		count = mfaBackupCodeDefaultCount
	}
	if count < 1 || count > mfaBackupCodeMaxCount {
		return nil, authenticationV1.ErrorBadRequest("backup code count must be between 1 and 20")
	}
	codes, err := generateBackupCodes(count)
	if err != nil {
		s.log.Errorf(ctx, "generate backup codes failed: %s", err.Error())
		return nil, authenticationV1.ErrorInternalServerError("generate backup codes failed")
	}
	hashes, err := s.hashBackupCodes(codes)
	if err != nil {
		s.log.Errorf(ctx, "hash backup codes failed: %s", err.Error())
		return nil, authenticationV1.ErrorInternalServerError("generate backup codes failed")
	}
	if s.backupCodeRepo == nil {
		return nil, authenticationV1.ErrorInternalServerError("backup code repository unavailable")
	}
	generatedAt := time.Now()
	if err := s.backupCodeRepo.ReplaceForUser(scope.ctx, scope.tenantID, scope.userID, factorID, hashes, generatedAt); err != nil {
		s.log.Errorf(ctx, "replace backup codes failed uid=%d: %s", uid, err.Error())
		return nil, authenticationV1.ErrorInternalServerError("generate backup codes failed")
	}
	s.log.Infof(ctx, "mfa backup codes regenerated uid=%d count=%d", uid, len(codes))
	return &authenticationV1.GenerateBackupCodesResponse{
		Codes:       codes,
		GeneratedAt: timestamppb.New(generatedAt),
	}, nil
}

// ListBackupCodes 查询备用码元信息（剩余可用数量与最近生成时间）。
func (s *MfaService) ListBackupCodes(ctx context.Context, _ *authenticationV1.ListBackupCodesRequest) (*authenticationV1.ListBackupCodesResponse, error) {
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}
	if s.backupCodeRepo == nil {
		return nil, authenticationV1.ErrorInternalServerError("backup code repository unavailable")
	}
	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}
	remaining, generatedAt, err := s.backupCodeRepo.ListStatus(scope.ctx, scope.tenantID, scope.userID)
	if err != nil {
		s.log.Errorf(ctx, "list backup codes failed uid=%d: %s", scope.userID, err.Error())
		return nil, authenticationV1.ErrorInternalServerError("list backup codes failed")
	}
	resp := &authenticationV1.ListBackupCodesResponse{Remaining: int32(remaining)}
	if generatedAt != nil {
		resp.GeneratedAt = timestamppb.New(*generatedAt)
	}
	return resp, nil
}

// DisableMFA 禁用/移除 MFA 凭证。
//   - 不传 user_id：操作当前登录用户本人（解绑自己的因子）。
//   - 传 user_id 指定他人：仅平台管理员允许，用于用户认证器丢失时的救援重置
//     （按 method 清空该用户该方法全部因子），记告警日志留痕。
func (s *MfaService) DisableMFA(ctx context.Context, req *authenticationV1.DisableMFARequest) (*emptypb.Empty, error) {
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}

	// 管理端救援路径：目标用户由因子行定位（凭 credential_id），或按 user_id+method 清空
	if target := req.GetUserId(); target != 0 && target != operator.GetUserId() {
		if !operator.GetIsPlatformAdmin() {
			return nil, authenticationV1.ErrorForbidden("only platform admin can reset mfa for others")
		}
		// 救援重置是平台级身份运维：不受当前代租户视角过滤，按目标 user_id 显式定位。
		adminCtx := viewer.WithSystemContext(ctx)

		if req.GetCredentialId() != "" {
			factorId, perr := parseFactorId(req.GetCredentialId())
			if perr != nil {
				return nil, authenticationV1.ErrorBadRequest("invalid credential id")
			}
			tid, uid, found, gerr := s.mfaFactorRepo.GetFactorById(adminCtx, factorId)
			if gerr != nil {
				return nil, authenticationV1.ErrorInternalServerError("disable mfa failed")
			}
			if !found || uid != target {
				return nil, authenticationV1.ErrorNotFound("mfa credential not found")
			}
			ok, derr := s.mfaFactorRepo.DeleteForUser(adminCtx, tid, uid, factorId)
			if derr != nil || !ok {
				return nil, authenticationV1.ErrorInternalServerError("disable mfa failed")
			}
		} else {
			method, merr := methodToEntity(req.GetMethod())
			if merr != nil {
				return nil, authenticationV1.ErrorBadRequest("method required when resetting by user")
			}
			// 目标用户可能在任意租户：以平台管理员视角全量查找其因子行定位 tenant
			tid, uid, found, gerr := s.mfaFactorRepo.FindFirstByUser(adminCtx, target, method)
			if gerr != nil {
				return nil, authenticationV1.ErrorInternalServerError("disable mfa failed")
			}
			if !found {
				return nil, authenticationV1.ErrorNotFound("mfa credential not found")
			}
			if _, derr := s.mfaFactorRepo.DeleteAllByUserMethod(adminCtx, tid, uid, method); derr != nil {
				return nil, authenticationV1.ErrorInternalServerError("disable mfa failed")
			}
		}

		s.log.Warnf(ctx, "admin [%d] reset mfa for user [%d], reason=%s", operator.GetUserId(), target, req.GetReason())
		return &emptypb.Empty{}, nil
	}

	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}

	// 本人路径 step-up（P3-1 修复）：拆掉第二因子是高价值目标——会话被劫持的
	// 攻击者可先 Disable 再绑定自己的 TOTP 持久化。proto 的 verifier oneof
	// 此前从未被消费：现强制要求当前有效 TOTP 码（劫持会话不含 TOTP secret，
	// 无法生成有效码）或登录口令二选一。管理端救援路径不受限（场景即
	// "认证器丢失"，且已有平台管理员闸门）。
	if req.GetTotpCode() != "" {
		factorId, plainSecret, serr := s.mfaFactorRepo.FindEnabledTotpForUser(scope.ctx, scope.tenantID, scope.userID)
		if serr != nil || factorId == 0 {
			return nil, authenticationV1.ErrorForbidden("no enabled totp factor to verify")
		}
		ok, verr := otpTotp.ValidateCustom(req.GetTotpCode(), plainSecret, time.Now(), otpTotp.ValidateOpts{
			Period:    30,
			Skew:      mfaTotpSkew,
			Digits:    otp.DigitsSix,
			Algorithm: otp.AlgorithmSHA1,
		})
		// 同码重放防线与登录挑战同款
		if ok && s.mfaChallengeCache != nil {
			ok = s.mfaChallengeCache.TryAcquireUsedTotpCode(ctx, scope.userID, req.GetTotpCode())
		}
		if verr != nil || !ok {
			return nil, authenticationV1.ErrorForbidden("invalid mfa code")
		}
	} else {
		// 刻意只接受 TOTP：口令可能已随会话被劫持者掌握，TOTP 码才是劫持者
		// 缺失的一环（第二因子的本义）。
		return nil, authenticationV1.ErrorBadRequest(
			"step-up verification required: current totp_code is required to disable mfa")
	}

	// 本人路径：按 credential_id 精确解绑；未传 credential_id 时按 method 清空
	// 本人该方法全部因子（兑现 proto 注释"指定凭证 id 或仅按方法禁用全部"的契约）
	if req.GetCredentialId() == "" {
		method, merr := methodToEntity(req.GetMethod())
		if merr != nil {
			return nil, authenticationV1.ErrorBadRequest("credential_id or method required")
		}
		n, derr := s.mfaFactorRepo.DeleteAllByUserMethod(scope.ctx, scope.tenantID, scope.userID, method)
		if derr != nil {
			return nil, authenticationV1.ErrorInternalServerError("disable mfa failed")
		}
		if n == 0 {
			return nil, authenticationV1.ErrorNotFound("mfa credential not found")
		}
		return &emptypb.Empty{}, nil
	}
	factorId, err := parseFactorId(req.GetCredentialId())
	if err != nil {
		return nil, authenticationV1.ErrorBadRequest("invalid credential id")
	}
	ok, err := s.mfaFactorRepo.DeleteForUser(scope.ctx, scope.tenantID, scope.userID, factorId)
	if err != nil {
		return nil, authenticationV1.ErrorInternalServerError("disable mfa failed")
	}
	if !ok {
		return nil, authenticationV1.ErrorNotFound("mfa credential not found")
	}
	return &emptypb.Empty{}, nil
}

// RevokeMFADevice 撤销指定 MFA 凭证（按 id），强制归属校验。
// 注意：由于本接口协议未携带 totp_code，若用户存在启用中的 TOTP 因子，
// 拒绝直接撤销以防绕过 DisableMFA 的 step-up 二次验证防线。
func (s *MfaService) RevokeMFADevice(ctx context.Context, req *authenticationV1.RevokeMFADeviceRequest) (*emptypb.Empty, error) {
	operator, err := auth.FromContext(ctx)
	if err != nil {
		return nil, err
	}
	scope, err := s.resolveOwnMFAScope(ctx, operator)
	if err != nil {
		return nil, err
	}
	if factorId, _, serr := s.mfaFactorRepo.FindEnabledTotpForUser(scope.ctx, scope.tenantID, scope.userID); serr == nil && factorId != 0 {
		return nil, authenticationV1.ErrorBadRequest(
			"step-up verification required: use DisableMFA with current totp_code to remove an enabled mfa device")
	}
	factorId, err := parseFactorId(req.GetCredentialId())
	if err != nil {
		return nil, authenticationV1.ErrorBadRequest("invalid credential id")
	}
	ok, err := s.mfaFactorRepo.DeleteForUser(scope.ctx, scope.tenantID, scope.userID, factorId)
	if err != nil {
		return nil, authenticationV1.ErrorInternalServerError("revoke mfa device failed")
	}
	if !ok {
		return nil, authenticationV1.ErrorNotFound("mfa credential not found")
	}
	return &emptypb.Empty{}, nil
}

// buildEnrolledProto 将仓储返回的因子元信息列表转为 proto EnrolledMethod 列表。
// 不含 secret。
func buildEnrolledProto(infos []data.EnrolledFactorInfo) []*authenticationV1.EnrolledMethod {
	out := make([]*authenticationV1.EnrolledMethod, 0, len(infos))
	for _, i := range infos {
		em := &authenticationV1.EnrolledMethod{
			Id:         fmt.Sprintf("%d", i.ID),
			Method:     i.Method,
			Display:    i.DisplayName,
			Enabled:    i.Enabled,
			CreatedAt:  nil,
			LastUsedAt: nil,
		}
		if i.CreatedAt != nil {
			em.CreatedAt = timestamppb.New(*i.CreatedAt)
		}
		if i.LastUsedAt != nil {
			em.LastUsedAt = timestamppb.New(*i.LastUsedAt)
		}
		out = append(out, em)
	}
	return out
}

// methodToEntity 将 proto MFAMethod 映射为 ent 因子方法枚举（仅 TOTP 本轮支持）。
func methodToEntity(m authenticationV1.MFAMethod) (usermfafactor.Method, error) {
	switch m {
	case authenticationV1.MFAMethod_TOTP:
		return usermfafactor.MethodTotp, nil
	}
	return "", fmt.Errorf("unsupported mfa method: %v", m)
}

// isASCII 判断字符串是否全为 ASCII（HTTP 头值合法性）。
func isASCII(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] > 0x7f {
			return false
		}
	}
	return s != ""
}

// parseFactorId 将 proto 返回的字符串形式 credential_id 解析为 int64 主键。
func parseFactorId(s string) (int64, error) {
	v, err := strconv.ParseInt(s, 10, 64)
	if err != nil || v <= 0 {
		return 0, fmt.Errorf("invalid factor id: %q", s)
	}
	return v, nil
}

// totpQrDataUri 将 otp.Key 的二维码图渲染为 PNG data URI，供前端 <img> 展示。
// 生成器（totp.Generate）产生的 key 是标准 otpauth URI，编码为二维码后可被
// Google Authenticator 等认证器 App 扫码导入。
func totpQrDataUri(key *otp.Key) (string, error) {
	if key == nil {
		return "", fmt.Errorf("nil totp key")
	}
	img, err := key.Image(240, 240)
	if err != nil {
		return "", fmt.Errorf("render qr failed: %w", err)
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return "", fmt.Errorf("encode qr png failed: %w", err)
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes()), nil
}
