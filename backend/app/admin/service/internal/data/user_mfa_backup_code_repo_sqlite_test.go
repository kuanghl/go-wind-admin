package data

import (
	"context"
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	entUserMfaFactor "go-wind-admin/app/admin/service/internal/data/ent/usermfafactor"
	"go-wind-admin/app/admin/service/internal/data/enttest"
)

func newUserMfaReposSqlite(t *testing.T) (*UserMfaFactorRepo, *UserMfaBackupCodeRepo) {
	t.Helper()
	entClient := enttest.NewEntClientForTest(t)
	return NewUserMfaFactorRepoForTest(entClient), NewUserMfaBackupCodeRepoForTest(entClient)
}

// TestUserMfaBackupCodeRepoSqlite_EnrollReplaceAndConsume 验证备用码的写入、状态查询、
// 校验、一次性消费与重新生成时的整体替换。
func TestUserMfaBackupCodeRepoSqlite_EnrollReplaceAndConsume(t *testing.T) {
	factorRepo, backupRepo := newUserMfaReposSqlite(t)
	ctx := enttest.NewSystemContext(context.Background())
	generatedAt := time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)

	factorID, err := factorRepo.CreateTotpFactorWithBackupCodes(
		ctx, 1, 10, "SECRET", "认证器", []string{"hash-1", "hash-2", "hash-3"}, generatedAt,
	)
	require.NoError(t, err)
	require.NotZero(t, factorID)

	rows, err := backupRepo.entClient.Client().UserMfaBackupCode.Query().All(ctx)
	require.NoError(t, err)
	require.Len(t, rows, 3, "绑定成功后应落 3 条备用码")
	for _, row := range rows {
		require.NotNil(t, row.FactorID)
		require.Equal(t, factorID, *row.FactorID, "备用码应关联新建的因子 ID")
		require.NotNil(t, row.CreatedAt)
		require.Equal(t, generatedAt.Unix(), row.CreatedAt.Unix(), "生成时间应落库")
		require.Nil(t, row.UsedAt, "新生成的备用码应为未使用")
	}

	remaining, at, err := backupRepo.ListStatus(ctx, 1, 10)
	require.NoError(t, err)
	require.Equal(t, 3, remaining)
	require.NotNil(t, at)
	require.Equal(t, generatedAt.Unix(), at.Unix())

	otherRemaining, otherAt, err := backupRepo.ListStatus(ctx, 2, 10)
	require.NoError(t, err)
	require.Zero(t, otherRemaining, "其他租户不应看到备用码")
	require.Nil(t, otherAt)

	matchedID, left, err := backupRepo.FindValidCode(ctx, 1, 10, func(hash string) (bool, error) {
		return hash == "hash-2", nil
	})
	require.NoError(t, err)
	require.NotZero(t, matchedID, "应命中第二个备用码")
	require.Equal(t, 2, left, "命中后剩余未用数量应减一")

	noMatch, left, err := backupRepo.FindValidCode(ctx, 1, 10, func(hash string) (bool, error) {
		return hash == "not-exist", nil
	})
	require.NoError(t, err)
	require.Zero(t, noMatch)
	require.Equal(t, 3, left, "未命中时不消耗备用码")

	consumed, err := backupRepo.ConsumeCode(ctx, 1, 10, matchedID, generatedAt.Add(time.Minute))
	require.NoError(t, err)
	require.True(t, consumed, "首次消费应成功")
	consumed, err = backupRepo.ConsumeCode(ctx, 1, 10, matchedID, generatedAt.Add(2*time.Minute))
	require.NoError(t, err)
	require.False(t, consumed, "同一备用码不可重复消费")

	remaining, _, err = backupRepo.ListStatus(ctx, 1, 10)
	require.NoError(t, err)
	require.Equal(t, 2, remaining, "消费后剩余数量应减少")

	// 重新生成：旧备用码整体作废，替换为新哈希
	replacedAt := generatedAt.Add(time.Hour)
	err = backupRepo.ReplaceForUser(ctx, 1, 10, factorID, []string{"new-1", "new-2"}, replacedAt)
	require.NoError(t, err)

	remaining, at, err = backupRepo.ListStatus(ctx, 1, 10)
	require.NoError(t, err)
	require.Equal(t, 2, remaining)
	require.NotNil(t, at)
	require.Equal(t, replacedAt.Unix(), at.Unix())

	oldMatched, _, err := backupRepo.FindValidCode(ctx, 1, 10, func(hash string) (bool, error) {
		return hash == "hash-1" || hash == "hash-2", nil
	})
	require.NoError(t, err)
	require.Zero(t, oldMatched, "重新生成后旧备用码应全部失效")

	newMatched, _, err := backupRepo.FindValidCode(ctx, 1, 10, func(hash string) (bool, error) {
		return hash == "new-2", nil
	})
	require.NoError(t, err)
	require.NotZero(t, newMatched, "重新生成的新备用码应可用")
}

// TestUserMfaBackupCodeRepoSqlite_CascadeDelete 验证新建因子会清理
// 旧备用码，且解绑/救援重置因子时备用码事务级联删除（不影响其他用户/租户）。
func TestUserMfaBackupCodeRepoSqlite_CascadeDelete(t *testing.T) {
	factorRepo, backupRepo := newUserMfaReposSqlite(t)
	client := backupRepo.entClient.Client()
	ctx := enttest.NewSystemContext(context.Background())
	now := time.Now()

	// 预置残留备用码，验证 CreateTotpFactorWithBackupCodes 会先清理同一用户的旧备用码
	require.NoError(t, client.UserMfaBackupCode.Create().
		SetTenantID(1).SetUserID(10).SetFactorID(999).
		SetCodeHash("stale").SetCreatedAt(now).Exec(ctx))

	factorID, err := factorRepo.CreateTotpFactorWithBackupCodes(
		ctx, 1, 10, "SECRET", "认证器", []string{"h1", "h2"}, now,
	)
	require.NoError(t, err)

	// 另一用户与另一租户的备用码不应被影响
	_, err = factorRepo.CreateTotpFactorWithBackupCodes(
		ctx, 1, 11, "SECRET2", "认证器2", []string{"u11"}, now,
	)
	require.NoError(t, err)
	otherTenantFactor, err := factorRepo.CreateTotpFactorWithBackupCodes(
		ctx, 2, 10, "SECRET3", "认证器3", []string{"t2"}, now,
	)
	require.NoError(t, err)

	rows, err := client.UserMfaBackupCode.Query().All(ctx)
	require.NoError(t, err)
	require.Len(t, rows, 4, "旧备用码应被替换，且其他用户/租户备用码保留")

	// 按 factor 删除：仅删除 (tenant=1,user=10) 的备用码
	deleted, err := factorRepo.DeleteForUser(ctx, 1, 10, factorID)
	require.NoError(t, err)
	require.True(t, deleted)

	remaining, _, err := backupRepo.ListStatus(ctx, 1, 10)
	require.NoError(t, err)
	require.Zero(t, remaining, "解绑因子后备用码应级联删除")
	remaining, _, err = backupRepo.ListStatus(ctx, 1, 11)
	require.NoError(t, err)
	require.Equal(t, 1, remaining, "其他用户备用码不应被误删")
	remaining, _, err = backupRepo.ListStatus(ctx, 2, 10)
	require.NoError(t, err)
	require.Equal(t, 1, remaining, "其他租户备用码不应被误删")

	// 按方法清空：删除该用户 TOTP 因子及其备用码
	n, err := factorRepo.DeleteAllByUserMethod(ctx, 1, 11, entUserMfaFactor.MethodTotp)
	require.NoError(t, err)
	require.Equal(t, 1, n)
	remaining, _, err = backupRepo.ListStatus(ctx, 1, 11)
	require.NoError(t, err)
	require.Zero(t, remaining)

	// 清理剩余因子以确认另一个租户的备用码仍在
	_, err = factorRepo.DeleteForUser(ctx, 2, 10, otherTenantFactor)
	require.NoError(t, err)
	remaining, _, err = backupRepo.ListStatus(ctx, 2, 10)
	require.NoError(t, err)
	require.Zero(t, remaining)
}
