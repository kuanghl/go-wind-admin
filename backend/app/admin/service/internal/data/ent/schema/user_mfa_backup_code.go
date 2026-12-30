package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/dialect/entsql"
	"entgo.io/ent/schema"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"

	"github.com/tx7do/go-crud/entgo/mixin"
)

// UserMfaBackupCode stores one-time recovery codes for a user's MFA factor.
// Only bcrypt hashes are persisted; plaintext codes are returned once at setup
// or regeneration time.
type UserMfaBackupCode struct {
	ent.Schema
}

func (UserMfaBackupCode) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entsql.Annotation{
			Table:     "sys_user_mfa_backup_codes",
			Charset:   "utf8mb4",
			Collation: "utf8mb4_bin",
		},
		entsql.WithComments(true),
		schema.Comment("用户 MFA 备用恢复码表"),
	}
}

func (UserMfaBackupCode) Fields() []ent.Field {
	return []ent.Field{
		field.Int64("user_id").
			Comment("关联主表的用户ID").
			Nillable().
			Optional(),

		field.Int64("factor_id").
			Comment("关联 MFA 因子ID").
			Nillable().
			Optional(),

		field.String("code_hash").
			Comment("备用码 bcrypt 哈希").
			MaxLen(255).
			NotEmpty().
			Nillable().
			Optional(),

		field.Time("used_at").
			Comment("使用时间（为空表示未使用）").
			Nillable().
			Optional(),
	}
}

func (UserMfaBackupCode) Mixin() []ent.Mixin {
	return []ent.Mixin{
		mixin.TimeAt{},
		mixin.AutoIncrementId64{},
		mixin.TenantID[int64]{},
	}
}

func (UserMfaBackupCode) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("tenant_id", "user_id", "used_at").
			StorageKey("idx_sys_user_mfa_backup_tenant_user_used"),
		index.Fields("tenant_id", "user_id", "factor_id").
			StorageKey("idx_sys_user_mfa_backup_tenant_user_factor"),
	}
}

func (UserMfaBackupCode) Policy() ent.Policy {
	return &TenantMutationGuardPolicy{}
}
