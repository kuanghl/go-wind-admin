<template>
  <div class="mfa-setting-item">
    <div class="setting-item-content">
      <span class="item-title">{{ $t("pages.user.secureSetting.mfaDevice") }}</span>
      <ElButton
        v-if="!hasTotp"
        type="primary"
        size="small"
        :loading="startEnroll.isPending.value"
        @click="handleStartEnroll"
      >
        {{ $t("pages.user.secureSetting.mfaStartBind") }}
      </ElButton>
      <ElButton
        v-else
        type="danger"
        size="small"
        plain
        :loading="disableMfa.isPending.value"
        @click="handleUnbind"
      >
        {{ $t("pages.user.secureSetting.mfaUnbind") }}
      </ElButton>
    </div>
    <div class="item-description">
      <template v-if="hasTotp">{{ $t("pages.user.secureSetting.mfaBoundDesc") }}</template>
      <template v-else>
        {{ $t("pages.user.secureSetting.mfaDeviceDesc") }}
        {{ $t("pages.user.secureSetting.mfaOptionalHint") }}
      </template>
    </div>
    <div v-if="hasTotp" class="backup-summary">
      <span>
        {{ $t("pages.user.secureSetting.mfaRemainingBackupCodes") }}:
        <strong>{{ backupRemaining }}</strong>
      </span>
      <span v-if="backupData?.generatedAt">
        {{ $t("pages.user.secureSetting.mfaGeneratedAt") }}:
        {{ formatTime(backupData.generatedAt) }}
      </span>
      <ElButton size="small" @click="openRegenerate">
        {{ $t("pages.user.secureSetting.mfaRegenerateBackupCodes") }}
      </ElButton>
    </div>

    <!-- 绑定弹窗：二维码 + 手动密钥 + 备用码 + 首码确认 -->
    <ElDrawer
      v-model="enrollVisible"
      :title="$t('pages.user.secureSetting.mfaBindTitle')"
      width="460px"
      align-center
      destroy-on-close
    >
      <div class="enroll-body">
        <p class="enroll-tip">{{ $t("pages.user.secureSetting.mfaScanQr") }}</p>
        <img v-if="qrUri" :src="qrUri" alt="TOTP QR" class="qr-img" />
        <p class="enroll-secret">
          {{ $t("pages.user.secureSetting.mfaManualEntry") }}:
          <code>{{ secret }}</code>
        </p>
        <div v-if="enrollBackupCodes.length" class="backup-box">
          <div class="backup-title">{{ $t("pages.user.secureSetting.mfaBackupCodesTitle") }}</div>
          <p class="enroll-tip">{{ $t("pages.user.secureSetting.mfaBackupCodesDesc") }}</p>
          <div class="backup-grid">
            <code v-for="code in enrollBackupCodes" :key="code">{{ code }}</code>
          </div>
          <div class="backup-actions">
            <ElButton size="small" @click="copyCodes(enrollBackupCodes)">
              {{ $t("pages.user.secureSetting.mfaBackupCodesCopy") }}
            </ElButton>
            <ElButton size="small" @click="downloadCodes(enrollBackupCodes)">
              {{ $t("pages.user.secureSetting.mfaBackupCodesDownload") }}
            </ElButton>
          </div>
          <p class="enroll-tip">{{ $t("pages.user.secureSetting.mfaBackupCodesNote") }}</p>
        </div>
        <p class="enroll-tip">{{ $t("pages.user.secureSetting.mfaEnterCode") }}</p>
        <ElInput
          v-model="confirmCode"
          :placeholder="$t('pages.user.secureSetting.mfaCodePlaceholder')"
          maxlength="6"
          inputmode="numeric"
          class="code-input"
          @keyup.enter="handleConfirmEnroll"
        />
      </div>
      <template #footer>
        <ElButton @click="closeEnroll">{{ $t("core.login.mfaCancel") }}</ElButton>
        <ElButton
          type="primary"
          :loading="confirmEnroll.isPending.value"
          :disabled="confirmCode.length !== 6"
          @click="handleConfirmEnroll"
        >
          {{ $t("pages.user.secureSetting.mfaConfirmBind") }}
        </ElButton>
      </template>
    </ElDrawer>

    <!-- 重新生成备用码：TOTP step-up -->
    <ElDialog
      v-model="regenerateVisible"
      :title="$t('pages.user.secureSetting.mfaRegenerateTitle')"
      width="420px"
      destroy-on-close
    >
      <p class="enroll-tip">{{ $t("pages.user.secureSetting.mfaRegenerateDesc") }}</p>
      <ElInput
        v-model="regenerateCode"
        :placeholder="$t('pages.user.secureSetting.mfaRegenerateCodePlaceholder')"
        maxlength="6"
        inputmode="numeric"
        autocomplete="one-time-code"
        class="code-input full"
        @keyup.enter="handleRegenerate"
      />
      <template #footer>
        <ElButton @click="regenerateVisible = false">
          {{ $t("core.login.mfaCancel") }}
        </ElButton>
        <ElButton
          type="primary"
          :loading="generateBackupCodes.isPending.value"
          :disabled="!regenerateCode.trim()"
          @click="handleRegenerate"
        >
          {{ $t("pages.user.secureSetting.mfaRegenerateSubmit") }}
        </ElButton>
      </template>
    </ElDialog>

    <!-- 新备用码仅展示一次 -->
    <ElDialog
      v-model="newCodesVisible"
      :title="$t('pages.user.secureSetting.mfaNewBackupCodesTitle')"
      width="420px"
      destroy-on-close
    >
      <p class="enroll-tip">{{ $t("pages.user.secureSetting.mfaNewBackupCodesNote") }}</p>
      <div class="backup-grid">
        <code v-for="code in newBackupCodes" :key="code">{{ code }}</code>
      </div>
      <template #footer>
        <ElButton @click="copyCodes(newBackupCodes)">
          {{ $t("pages.user.secureSetting.mfaBackupCodesCopy") }}
        </ElButton>
        <ElButton @click="downloadCodes(newBackupCodes)">
          {{ $t("pages.user.secureSetting.mfaBackupCodesDownload") }}
        </ElButton>
        <ElButton type="primary" @click="newCodesVisible = false">
          {{ $t("pages.user.secureSetting.mfaClose") }}
        </ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, h, ref } from "vue";
import {
  ElButton,
  ElDialog,
  ElDrawer,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElNotification,
} from "element-plus";

import {
  useGetMfaStatus,
  useStartEnrollMfa,
  useConfirmEnrollMfa,
  useDisableMfa,
  useListBackupCodes,
  useGenerateBackupCodes,
} from "@/api/composables";
import { $t } from "@go-wind/admin-element";

const { data: statusData, refetch } = useGetMfaStatus();
const { data: backupData, refetch: refetchBackup } = useListBackupCodes();
const enrolledItems = computed(() => statusData.value?.enrolled ?? []);
const totpItems = computed(() =>
  enrolledItems.value.filter((m) => m.method === "TOTP" && m.enabled)
);
const hasTotp = computed(() => totpItems.value.length > 0);
const backupRemaining = computed(() => backupData.value?.remaining ?? 0);

function formatTime(value?: string | number | Date): string {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

// 绑定流程状态
const enrollVisible = ref(false);
const qrUri = ref("");
const secret = ref("");
const opId = ref("");
const confirmCode = ref("");
const enrollBackupCodes = ref<string[]>([]);

// 重新生成备用码状态
const regenerateVisible = ref(false);
const regenerateCode = ref("");
const newCodesVisible = ref(false);
const newBackupCodes = ref<string[]>([]);

const startEnroll = useStartEnrollMfa({
  onSuccess: (resp: any) => {
    const totpResult = resp?.result?.totp ?? resp?.totp;
    if (totpResult) {
      qrUri.value = totpResult.qrCodeDataUri ?? "";
      secret.value = totpResult.secret ?? "";
      opId.value = resp.operationId ?? "";
      enrollBackupCodes.value = resp.backupCodes ?? resp.backup_codes ?? [];
      enrollVisible.value = true;
    } else {
      ElNotification.error($t("pages.user.secureSetting.mfaEnrollStartFailed"));
    }
  },
  onError: (err: Error) =>
    ElNotification.error(err.message || $t("pages.user.secureSetting.mfaEnrollStartFailed")),
});

const confirmEnroll = useConfirmEnrollMfa({
  onSuccess: (resp: any) => {
    if (resp?.success) {
      ElNotification.success($t("pages.user.secureSetting.mfaBindSuccess"));
      closeEnroll();
      refetch();
      refetchBackup();
    } else {
      ElNotification.error($t("pages.user.secureSetting.mfaBindFailed"));
    }
  },
  onError: (err: Error) =>
    ElNotification.error(err.message || $t("pages.user.secureSetting.mfaBindFailed")),
});

const disableMfa = useDisableMfa({
  onSuccess: () => {
    ElNotification.success($t("pages.user.secureSetting.mfaUnbindSuccess"));
    refetch();
    refetchBackup();
  },
  onError: (err: Error) =>
    ElNotification.error(err.message || $t("pages.user.secureSetting.mfaUnbindFailed")),
});

const generateBackupCodes = useGenerateBackupCodes({
  onSuccess: (resp: any) => {
    newBackupCodes.value = resp?.codes ?? [];
    regenerateVisible.value = false;
    regenerateCode.value = "";
    newCodesVisible.value = true;
    ElNotification.success($t("pages.user.secureSetting.mfaRegenerateSuccess"));
    refetchBackup();
  },
  onError: (err: Error) => {
    console.error("[MFA] regenerate backup codes failed:", err);
    ElNotification.error(err.message || $t("pages.user.secureSetting.mfaRegenerateFailed"));
  },
});

const handleStartEnroll = () => {
  startEnroll.mutate({ method: "TOTP" } as any);
};

const handleConfirmEnroll = () => {
  if (confirmCode.value.length !== 6 || !opId.value) return;
  confirmEnroll.mutate({
    method: "TOTP",
    operationId: opId.value,
    totpCode: confirmCode.value,
  } as any);
};

const closeEnroll = () => {
  enrollVisible.value = false;
  qrUri.value = "";
  secret.value = "";
  opId.value = "";
  confirmCode.value = "";
  enrollBackupCodes.value = [];
};

const openRegenerate = () => {
  regenerateCode.value = "";
  regenerateVisible.value = true;
};

const handleRegenerate = () => {
  const code = regenerateCode.value.trim();
  if (!code) {
    ElMessage.error($t("pages.user.secureSetting.mfaRegenerateCodeRequired"));
    return;
  }
  generateBackupCodes.mutate({ count: 8, totpCode: code } as any);
};

const copyCodes = async (codes: string[]) => {
  try {
    await navigator.clipboard.writeText(codes.join("\n"));
    ElMessage.success($t("pages.user.secureSetting.mfaBackupCodesCopied"));
  } catch (error) {
    console.error("[MFA] copy backup codes failed:", error);
    ElMessage.error($t("pages.user.secureSetting.mfaBackupCodesCopyFailed"));
  }
};

const downloadCodes = (codes: string[]) => {
  const blob = new Blob([`${codes.join("\n")}\n`], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "gowind-mfa-backup-codes.txt";
  anchor.click();
  URL.revokeObjectURL(url);
};

// P3 step-up：解绑须提供当前有效 TOTP 码——会话被劫持者拿不到 TOTP
// secret，无法通过验证，封死"解绑→重绑自己的认证器"的持久化路径。
const handleUnbind = () => {
  const target = totpItems.value[0];
  if (!target) return;
  let code = "";
  ElMessageBox.confirm(
    $t("pages.user.secureSetting.mfaUnbindConfirmContent"),
    $t("pages.user.secureSetting.mfaUnbindConfirmTitle"),
    {
      confirmButtonText: $t("pages.user.secureSetting.mfaUnbind"),
      cancelButtonText: $t("core.login.mfaCancel"),
      type: "warning",
      // step-up 输入：当前验证器 6 位码
      message: h("div", null, [
        h("p", null, $t("pages.user.secureSetting.mfaUnbindConfirmContent")),
        h(ElInput, {
          modelValue: code,
          "onUpdate:modelValue": (v: string) => (code = v),
          placeholder: $t("pages.user.secureSetting.mfaUnbindCodePlaceholder"),
          autocomplete: "one-time-code",
        }),
      ]),
      showCancelButton: true,
    }
  )
    .then(() => {
      code = code.trim();
      if (!code) {
        ElMessage.error($t("pages.user.secureSetting.mfaUnbindCodeRequired"));
        return;
      }
      disableMfa.mutate({ credentialId: target.id, method: "TOTP", totpCode: code } as any);
    })
    .catch((error) => {
      // 用户取消/关闭确认框属正常交互；仅异常非取消值时记录
      if (error !== "cancel" && error !== "close") {
        console.warn("[MFA] unbind confirmation failed:", error);
      }
    });
};
</script>

<style lang="scss" scoped>
.setting-item-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 8px;
}

.item-title {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
}

.item-description {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.5;
}

.backup-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.enroll-body {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.enroll-tip {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  margin: 4px 0;
}

.qr-img {
  width: 200px;
  height: 200px;
}

.enroll-secret {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  word-break: break-all;
  text-align: center;
}

.backup-box {
  width: 100%;
  margin: 12px 0;
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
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
  margin: 8px 0;
  width: 100%;
}

.backup-grid code {
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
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

.code-input.full {
  max-width: none;
  width: 100%;
}
</style>
