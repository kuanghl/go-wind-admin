<script lang="ts" setup>
import type { VbenFormSchema } from '@vben/common-ui';

import { computed, h, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import { AuthenticationLogin, z } from '@vben/common-ui';
import { $t } from '@vben/locales';
import { useAccessStore } from '@vben/stores';

import { router } from '#/router';
import { useAuthStore } from '#/stores';

defineOptions({ name: 'MfaChallenge' });

const authStore = useAuthStore();
const accessStore = useAccessStore();
const route = useRoute();

const mode = ref<'totp' | 'backup'>('totp');
const subtitle = computed(() =>
  mode.value === 'totp'
    ? $t('authentication.mfaDesc')
    : $t('page.auth.mfaBackupDesc'),
);

const formSchema = computed((): VbenFormSchema[] => {
  return [
    {
      component: 'VbenInput',
      componentProps:
        mode.value === 'totp'
          ? {
              placeholder: $t('authentication.mfaCodePlaceholder'),
              autocomplete: 'one-time-code',
              inputmode: 'numeric',
              maxlength: 6,
            }
          : {
              placeholder: $t('page.auth.mfaBackupCodePlaceholder'),
              autocomplete: 'off',
              inputmode: 'text',
              maxlength: 16,
            },
      fieldName: 'code',
      label:
        mode.value === 'totp'
          ? $t('authentication.mfaCodeLabel')
          : $t('page.auth.mfaBackupCodeLabel'),
      rules:
        mode.value === 'totp'
          ? z
              .string()
              .min(1, { message: $t('authentication.mfaCodeRequired') })
              .regex(/^\d{6}$/, { message: $t('authentication.mfaCodeFormatError') })
          : z
              .string()
              .min(1, { message: $t('page.auth.mfaBackupCodeRequired') })
              .min(8, { message: $t('page.auth.mfaBackupCodeFormatError') }),
    },
  ];
});

async function handleSubmit(values: Record<string, any>) {
  if (!accessStore.mfaOperationId) {
    await router.push({ name: 'Login' });
    return;
  }
  // 验证成功后回到进入登录流程前的原目标页（由 store 登录分支透传）
  const redirect = (route.query.redirect as string) || '';
  const safeRedirect = redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '';
  // 有 redirect 才传 onSuccess（覆盖默认 homePath 跳转）；空时走默认跳转
  const code = String(values.code ?? '').trim();
  const result = await authStore.completeMfaChallenge(
    code,
    safeRedirect ? async () => { await router.replace(safeRedirect); } : undefined,
  );
  if (!result?.userInfo) {
    // 验证失败：completeMfaChallenge 内部已通知错误并清理状态，回登录页重新走流程
    await router.push({ name: 'Login' });
  }
}

async function handleCancel() {
  accessStore.mfaOperationId = null;
  await router.push({ name: 'Login' });
}

// 取消按钮：通过 footer 插槽注入（AuthenticationLogin 不原生提供取消）
const renderCancel = () =>
  h(
    'button',
    {
      type: 'button',
      class: 'mfa-cancel-btn',
      onClick: handleCancel,
    },
    $t('authentication.mfaCancel'),
  );

onMounted(() => {
  // 直接访问挑战页但无待验证状态时，回登录页
  if (!accessStore.mfaOperationId) {
    router.push({ name: 'Login' });
  }
});
</script>

<template>
  <div>
    <div class="mb-7">
      <h2
        class="text-foreground mb-3 text-3xl font-bold leading-9 tracking-tight lg:text-4xl"
      >
        {{ $t('authentication.mfaTitle') }}
      </h2>
      <p class="text-muted-foreground text-sm lg:text-md">
        {{ subtitle }}
      </p>
    </div>

    <div
      class="rounded-3xl border border-border bg-card p-8 shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
    >
      <div class="mfa-mode-switch">
        <button
          type="button"
          class="mfa-mode-btn"
          :class="{ 'is-active': mode === 'totp' }"
          :aria-pressed="mode === 'totp'"
          @click="mode = 'totp'"
        >
          {{ $t('page.auth.mfaTotpMode') }}
        </button>
        <button
          type="button"
          class="mfa-mode-btn"
          :class="{ 'is-active': mode === 'backup' }"
          :aria-pressed="mode === 'backup'"
          @click="mode = 'backup'"
        >
          {{ $t('page.auth.mfaBackupMode') }}
        </button>
      </div>
      <AuthenticationLogin
        :key="mode"
        :form-schema="formSchema"
        :loading="authStore.loginLoading"
        :show-code-login="false"
        :show-forget-password="false"
        :show-qrcode-login="false"
        :show-register="false"
        :show-remember-me="false"
        :show-third-party-login="false"
        :submit-button-text="$t('authentication.mfaVerify')"
        @submit="handleSubmit"
      >
        <!-- 内置标题已移到卡片外，置空默认标题块 -->
        <template #title><span class="hidden"></span></template>
        <template #to-register>
          <component :is="renderCancel" />
        </template>
      </AuthenticationLogin>
    </div>
  </div>
</template>

<style scoped>
.mfa-mode-switch {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 16px;
}
.mfa-mode-btn {
  padding: 6px 14px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  background: transparent;
  color: hsl(var(--muted-foreground));
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.mfa-mode-btn.is-active {
  border-color: hsl(var(--primary));
  background: color-mix(in srgb, hsl(var(--primary)) 10%, transparent);
  color: hsl(var(--primary));
}
.mfa-mode-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px hsl(var(--ring));
}

:deep(.mfa-cancel-btn) {
  margin-top: 8px;
  width: 100%;
  padding: 8px 0;
  border-radius: 8px;
  border: 1px solid hsl(var(--border));
  background: transparent;
  color: hsl(var(--muted-foreground));
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s, border-color 0.2s;
}

:deep(.mfa-cancel-btn:hover) {
  background: hsl(var(--accent));
  color: hsl(var(--foreground));
}

:deep(.mfa-cancel-btn:focus-visible) {
  outline: none;
  box-shadow: 0 0 0 2px hsl(var(--ring));
}
</style>
