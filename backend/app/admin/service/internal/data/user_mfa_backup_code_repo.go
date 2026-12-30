package data

import (
	"context"
	"fmt"
	"time"

	entCrud "github.com/tx7do/go-crud/entgo"
	"github.com/tx7do/kratos-bootstrap/bootstrap"
	bLogger "github.com/tx7do/kratos-bootstrap/logger"

	"go-wind-admin/app/admin/service/internal/data/ent"
	"go-wind-admin/app/admin/service/internal/data/ent/usermfabackupcode"
)

// UserMfaBackupCodeRepo stores and consumes one-time MFA recovery code hashes.
type UserMfaBackupCodeRepo struct {
	entClient *entCrud.EntClient[*ent.Client]
	log       *bLogger.Helper
}

func NewUserMfaBackupCodeRepo(
	ctx *bootstrap.Context,
	entClient *entCrud.EntClient[*ent.Client],
) *UserMfaBackupCodeRepo {
	return &UserMfaBackupCodeRepo{
		entClient: entClient,
		log:       ctx.NewLoggerHelper("user-mfa-backup-code/repo/admin-service"),
	}
}

// ReplaceForUser atomically replaces all recovery-code rows for a user's TOTP factor.
func (r *UserMfaBackupCodeRepo) ReplaceForUser(
	ctx context.Context,
	tenantID, userID, factorID int64,
	codeHashes []string,
	generatedAt time.Time,
) error {
	tx, err := r.entClient.Client().Tx(ctx)
	if err != nil {
		r.log.Errorf(ctx, "begin replace backup codes tx failed: %s", err.Error())
		return fmt.Errorf("replace backup codes failed")
	}
	if _, err = tx.UserMfaBackupCode.Delete().
		Where(
			usermfabackupcode.TenantIDEQ(tenantID),
			usermfabackupcode.UserIDEQ(userID),
		).
		Exec(ctx); err != nil {
		_ = tx.Rollback()
		r.log.Errorf(ctx, "delete old backup codes failed: %s", err.Error())
		return fmt.Errorf("replace backup codes failed")
	}
	for _, hash := range codeHashes {
		if hash == "" {
			continue
		}
		if _, err = tx.UserMfaBackupCode.Create().
			SetTenantID(tenantID).
			SetUserID(userID).
			SetFactorID(factorID).
			SetCodeHash(hash).
			SetCreatedAt(generatedAt).
			Save(ctx); err != nil {
			_ = tx.Rollback()
			r.log.Errorf(ctx, "insert backup code failed: %s", err.Error())
			return fmt.Errorf("replace backup codes failed")
		}
	}
	if err = tx.Commit(); err != nil {
		r.log.Errorf(ctx, "commit replace backup codes tx failed: %s", err.Error())
		return fmt.Errorf("replace backup codes failed")
	}
	return nil
}

// ListStatus returns the count of unused codes and the latest generation time.
func (r *UserMfaBackupCodeRepo) ListStatus(
	ctx context.Context,
	tenantID, userID int64,
) (remaining int, generatedAt *time.Time, err error) {
	rows, qerr := r.entClient.Client().UserMfaBackupCode.Query().
		Where(
			usermfabackupcode.TenantIDEQ(tenantID),
			usermfabackupcode.UserIDEQ(userID),
		).
		All(ctx)
	if qerr != nil {
		r.log.Errorf(ctx, "list backup codes failed: %s", qerr.Error())
		return 0, nil, fmt.Errorf("list backup codes failed")
	}
	for _, row := range rows {
		if row.UsedAt == nil {
			remaining++
		}
		if row.CreatedAt != nil && (generatedAt == nil || row.CreatedAt.After(*generatedAt)) {
			copied := *row.CreatedAt
			generatedAt = &copied
		}
	}
	return remaining, generatedAt, nil
}

// FindValidCode verifies an unused code without consuming it. Returns the matched row id
// (0 if none) and the number of remaining unused codes after an eventual consumption.
func (r *UserMfaBackupCodeRepo) FindValidCode(
	ctx context.Context,
	tenantID, userID int64,
	verify func(codeHash string) (bool, error),
) (codeID int64, remaining int, err error) {
	rows, qerr := r.entClient.Client().UserMfaBackupCode.Query().
		Where(
			usermfabackupcode.TenantIDEQ(tenantID),
			usermfabackupcode.UserIDEQ(userID),
			usermfabackupcode.UsedAtIsNil(),
		).
		All(ctx)
	if qerr != nil {
		r.log.Errorf(ctx, "query unused backup codes failed: %s", qerr.Error())
		return 0, 0, fmt.Errorf("query backup codes failed")
	}
	for _, row := range rows {
		if row.CodeHash == nil {
			continue
		}
		ok, verr := verify(*row.CodeHash)
		if verr != nil {
			r.log.Errorf(ctx, "verify backup code hash failed: %s", verr.Error())
			return 0, len(rows), fmt.Errorf("verify backup code failed")
		}
		if ok {
			return row.ID, len(rows) - 1, nil
		}
	}
	return 0, len(rows), nil
}

// ConsumeCode atomically marks a previously matched backup code as used.
func (r *UserMfaBackupCodeRepo) ConsumeCode(
	ctx context.Context,
	tenantID, userID, codeID int64,
	usedAt time.Time,
) (bool, error) {
	n, err := r.entClient.Client().UserMfaBackupCode.Update().
		Where(
			usermfabackupcode.IDEQ(codeID),
			usermfabackupcode.TenantIDEQ(tenantID),
			usermfabackupcode.UserIDEQ(userID),
			usermfabackupcode.UsedAtIsNil(),
		).
		SetUsedAt(usedAt).
		Save(ctx)
	if err != nil {
		r.log.Errorf(ctx, "consume backup code failed: %s", err.Error())
		return false, fmt.Errorf("consume backup code failed")
	}
	return n > 0, nil
}
