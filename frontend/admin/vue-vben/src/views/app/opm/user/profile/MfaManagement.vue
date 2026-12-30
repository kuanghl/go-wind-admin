<script lang="ts" setup>
import { computed, h, ref } from 'vue';

import { Button, Image, Input, Modal, notification } from 'ant-design-vue';

import { $t } from '@vben/locales';

import {
  useGetMfaStatus,
  useStartEnrollMfa,
  useConfirmEnrollMfa,
  useDisableMfa,
  useListBackupCodes,
  useGenerateBackupCodes,
} from '#/api/composables';

const { data: statusData, refetch } = useGetMfaStatus();
const { data: backupData, refetch: refetchBackup } = useListBackupCodes();
const enrolledItems = computed(() => statusData.value?.enrolled ?? []);
const totpItems = computed(() =>
  enrolledItems.value.filter((m) => m.method === 'TOTP' && m.enabled),
);
const hasTotp = computed(() => totpItems.value.length > 0);
const backupRemaining = computed(() => backupData.value?.remaining ?? 0);

function formatTime(value?: string | number | Date): string {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

// 绑定流程状态
const enrollVisible = ref(false);
const qrUri = ref('');
const secret = ref('');
const opId = ref('');
const confirmCode = ref('');
const enrollBackupCodes = ref<string[]>([]);

// 重新生成备用码状态
const regenerateVisible = ref(false);
const regenerateCode = ref('');
const newCodesVisible = ref(false);
const newBackupCodes = ref<string[]>([]);

const startEnroll = useStartEnrollMfa({
  onSuccess: (resp: any) => {
    const totpResult = resp?.result?.totp ?? resp?.totp;
    if (totpResult) {
      qrUri.value = totpResult.qrCodeDataUri ?? '';
      secret.value = totpResult.secret ?? '';
      opId.value = resp.operationId ?? '';
      enrollBackupCodes.value = resp.backupCodes ?? resp.backup_codes ?? [];
      enrollVisible.value = true;
    } else {
      notification.error({ message: $t('authentication.mfaEnrollStartFailed') });
    }
  },
  onError: (err: Error) =>
    notification.error({
      message: err.message || $t('authentication.mfaEnrollStartFailed'),
    }),
});

const confirmEnroll = useConfirmEnrollMfa({
  onSuccess: (resp: any) => {
    if (resp?.success) {
      notification.success({ message: $t('authentication.mfaBindSuccess') });
      closeEnroll();
      refetch();
      refetchBackup();
    } else {
      notification.error({ message: $t('authentication.mfaBindFailed') });
    }
  },
  onError: (err: Error) =>
    notification.error({ message: err.message || $t('authentication.mfaBindFailed') }),
});

const disableMfa = useDisableMfa({
  onSuccess: () => {
    notification.success({ message: $t('authentication.mfaUnbindSuccess') });
    refetch();
    refetchBackup();
  },
  onError: (err: Error) =>
    notification.error({ message: err.message || $t('authentication.mfaUnbindFailed') }),
});

const generateBackupCodes = useGenerateBackupCodes({
  onSuccess: (resp: any) => {
    newBackupCodes.value = resp?.codes ?? [];
    regenerateVisible.value = false;
    regenerateCode.value = '';
    newCodesVisible.value = true;
    notification.success({ message: $t('page.auth.mfaRegenerateSuccess') });
    refetchBackup();
  },
  onError: (err: Error) => {
    console.error('[MFA] regenerate backup codes failed:', err);
    notification.error({ message: err.message || $t('page.auth.mfaRegenerateFailed') });
  },
});

const handleStartEnroll = () => {
  startEnroll.mutate({ method: 'TOTP' } as any);
};

const handleConfirmEnroll = () => {
  if (confirmCode.value.length !== 6 || !opId.value) return;
  confirmEnroll.mutate({
    method: 'TOTP',
    operationId: opId.value,
    totpCode: confirmCode.value,
  } as any);
};

const closeEnroll = () => {
  enrollVisible.value = false;
  qrUri.value = '';
  secret.value = '';
  opId.value = '';
  confirmCode.value = '';
  enrollBackupCodes.value = [];
};

const openRegenerate = () => {
  regenerateCode.value = '';
  regenerateVisible.value = true;
};

const handleRegenerate = () => {
  const code = regenerateCode.value.trim();
  if (!code) {
    notification.error({ message: $t('page.auth.mfaRegenerateCodeRequired') });
    return;
  }
  generateBackupCodes.mutate({ count: 8, totpCode: code } as any);
};

const copyCodes = async (codes: string[]) => {
  try {
    await navigator.clipboard.writeText(codes.join('\n'));
    notification.success({ message: $t('page.auth.mfaBackupCodesCopied') });
  } catch (error) {
    console.error('[MFA] copy backup codes failed:', error);
    notification.error({ message: $t('page.auth.mfaBackupCodesCopyFailed') });
  }
};

const downloadCodes = (codes: string[]) => {
  const blob = new Blob([`${codes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'gowind-mfa-backup-codes.txt';
  anchor.click();
  URL.revokeObjectURL(url);
};

const handleUnbind = () => {
  const target = totpItems.value[0];
  if (!target) return;
  let code = '';
  Modal.confirm({
    title: $t('authentication.mfaUnbindConfirmTitle'),
    content: () =>
      h('div', null, [
        h('p', null, $t('page.auth.mfaUnbindConfirmContent')),
        h(Input, {
          value: code,
          'onUpdate:value': (v: string) => (code = v),
          placeholder: $t('authentication.mfaUnbindCodePlaceholder'),
          autocomplete: 'one-time-code',
        }),
      ]),
    okText: $t('authentication.mfaUnbind'),
    okType: 'danger',
    cancelText: $t('authentication.mfaCancel'),
    onOk: () => {
      code = code.trim();
      if (!code) {
        notification.error({ message: $t('authentication.mfaUnbindCodeRequired') });
        return Promise.reject();
      }
      disableMfa.mutate({ credentialId: target.id, method: 'TOTP', totpCode: code } as any);
    },
  });
};
</script>

<template>
  <div class="mfa-management">
    <div class="mfa-row">
      <div class="mfa-info">
        <div class="mfa-title">{{ $t('authentication.mfaDeviceTitle') }}</div>
        <div class="mfa-desc">
          <template v-if="hasTotp">
            {{ $t('authentication.mfaBoundDesc') }}
          </template>
          <template v-else>
            {{ $t('authentication.mfaDeviceDesc') }}
            {{ $t('page.auth.mfaOptionalHint') }}
          </template>
        </div>
        <div v-if="hasTotp" class="backup-summary">
          <span>
            {{ $t('page.auth.mfaRemainingBackupCodes') }}:
            <strong>{{ backupRemaining }}</strong>
          </span>
          <span v-if="backupData?.generatedAt">
            {{ $t('page.auth.mfaGeneratedAt') }}:
            {{ formatTime(backupData.generatedAt) }}
          </span>
        </div>
      </div>
      <div class="mfa-actions">
        <Button
          v-if="!hasTotp"
          type="primary"
          size="small"
          :loading="startEnroll.isPending.value"
          @click="handleStartEnroll"
        >
          {{ $t('authentication.mfaStartBind') }}
        </Button>
        <template v-else>
          <Button size="small" @click="openRegenerate">
            {{ $t('page.auth.mfaRegenerateBackupCodes') }}
          </Button>
          <Button
            danger
            size="small"
            :loading="disableMfa.isPending.value"
            @click="handleUnbind"
          >
            {{ $t('authentication.mfaUnbind') }}
          </Button>
        </template>
      </div>
    </div>

    <Modal
      v-model:open="enrollVisible"
      :title="$t('authentication.mfaBindTitle')"
      :footer="null"
      width="460px"
      destroy-on-close
    >
      <div class="enroll-body">
        <p class="enroll-tip">{{ $t('authentication.mfaScanQr') }}</p>
        <Image v-if="qrUri" :src="qrUri" :width="200" :height="200" />
        <p class="enroll-secret">
          {{ $t('authentication.mfaManualEntry') }}:
          <code>{{ secret }}</code>
        </p>
        <div v-if="enrollBackupCodes.length" class="backup-box">
          <div class="backup-title">{{ $t('page.auth.mfaBackupCodesTitle') }}</div>
          <p class="enroll-tip">{{ $t('page.auth.mfaBackupCodesDesc') }}</p>
          <div class="backup-grid">
            <code v-for="code in enrollBackupCodes" :key="code">{{ code }}</code>
          </div>
          <div class="backup-actions">
            <Button size="small" @click="copyCodes(enrollBackupCodes)">
              {{ $t('page.auth.mfaBackupCodesCopy') }}
            </Button>
            <Button size="small" @click="downloadCodes(enrollBackupCodes)">
              {{ $t('page.auth.mfaBackupCodesDownload') }}
            </Button>
          </div>
          <p class="enroll-tip">{{ $t('page.auth.mfaBackupCodesNote') }}</p>
        </div>
        <p class="enroll-tip">{{ $t('authentication.mfaEnterCode') }}</p>
        <Input
          v-model:value="confirmCode"
          :placeholder="$t('authentication.mfaCodePlaceholder')"
          :maxlength="6"
          class="code-input"
          @keyup.enter="handleConfirmEnroll"
        />
        <div class="enroll-footer">
          <Button @click="closeEnroll">{{ $t('authentication.mfaCancel') }}</Button>
          <Button
            type="primary"
            :loading="confirmEnroll.isPending.value"
            :disabled="confirmCode.length !== 6"
            @click="handleConfirmEnroll"
          >
            {{ $t('authentication.mfaConfirmBind') }}
          </Button>
        </div>
      </div>
    </Modal>

    <Modal
      v-model:open="regenerateVisible"
      :title="$t('page.auth.mfaRegenerateTitle')"
      :confirm-loading="generateBackupCodes.isPending.value"
      :ok-text="$t('page.auth.mfaRegenerateSubmit')"
      :cancel-text="$t('authentication.mfaCancel')"
      @ok="handleRegenerate"
    >
      <p class="enroll-tip">{{ $t('page.auth.mfaRegenerateDesc') }}</p>
      <Input
        v-model:value="regenerateCode"
        :placeholder="$t('page.auth.mfaRegenerateCodePlaceholder')"
        :maxlength="6"
        autocomplete="one-time-code"
        @keyup.enter="handleRegenerate"
      />
    </Modal>

    <Modal
      v-model:open="newCodesVisible"
      :title="$t('page.auth.mfaNewBackupCodesTitle')"
      width="420px"
      destroy-on-close
    >
      <p class="enroll-tip">{{ $t('page.auth.mfaNewBackupCodesNote') }}</p>
      <div class="backup-grid">
        <code v-for="code in newBackupCodes" :key="code">{{ code }}</code>
      </div>
      <template #footer>
        <Button @click="copyCodes(newBackupCodes)">
          {{ $t('page.auth.mfaBackupCodesCopy') }}
        </Button>
        <Button @click="downloadCodes(newBackupCodes)">
          {{ $t('page.auth.mfaBackupCodesDownload') }}
        </Button>
        <Button type="primary" @click="newCodesVisible = false">
          {{ $t('page.auth.mfaClose') }}
        </Button>
      </template>
    </Modal>
  </div>
</template>

<style lang="less" scoped>
.mfa-management {
  padding: 16px 0;
}

.mfa-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.mfa-info {
  flex: 1;
  min-width: 0;
}

.mfa-title {
  font-size: 14px;
  font-weight: 500;
}

.mfa-desc {
  margin-top: 4px;
  font-size: 13px;
  color: hsl(var(--muted-foreground));
  line-height: 1.5;
}

.backup-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.mfa-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.enroll-body {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.enroll-tip {
  margin: 4px 0;
  font-size: 13px;
  color: hsl(var(--muted-foreground));
}

.enroll-secret {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  word-break: break-all;
  text-align: center;
}

.backup-box {
  width: 100%;
  margin: 12px 0;
  padding: 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.backup-title {
  font-size: 13px;
  font-weight: 600;
}

.backup-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
  margin: 8px 0;
}

.backup-grid code {
  padding: 6px 8px;
  border-radius: 6px;
  background: hsl(var(--accent));
  text-align: center;
  letter-spacing: 0.04em;
  font-size: 13px;
}

.backup-actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.code-input {
  max-width: 200px;
  text-align: center;
}

.enroll-footer {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
</style>
