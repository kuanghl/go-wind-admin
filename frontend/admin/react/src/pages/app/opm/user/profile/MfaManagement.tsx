import { useRef, useState } from 'react';
import type { InputRef } from 'antd';
import { Alert, Button, Input, Modal, Spin, Tag, App } from 'antd';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetMfaStatus,
  useStartEnrollMfa,
  useConfirmEnrollMfa,
  useDisableMfa,
  useListBackupCodes,
  useGenerateBackupCodes,
} from '@/api/hooks/mfa';

function formatTime(value?: string | number | Date): string {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

/**
 * MFA 管理：展示当前 TOTP 绑定状态，支持绑定（扫码 + 首码验证 + 备用码）、
 * 解绑、查看剩余备用码与重新生成备用码。
 */
const MfaManagement = () => {
  const { t } = useTranslation('profile');
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();

  const { data: statusData, isLoading } = useGetMfaStatus();
  const enrolledItems = statusData?.enrolled ?? [];
  const hasTotp = enrolledItems.some(
    (m) => m.method === 'TOTP' && m.enabled,
  );
  const { data: backupStatus } = useListBackupCodes(hasTotp);
  const backupRemaining = backupStatus?.remaining ?? 0;

  // 绑定流程状态
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [qrUri, setQrUri] = useState<string>('');
  const [secret, setSecret] = useState<string>('');
  const [opId, setOpId] = useState<string>('');
  const [confirmCode, setConfirmCode] = useState('');
  const [enrollBackupCodes, setEnrollBackupCodes] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // 重新生成备用码状态
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [regenerateCode, setRegenerateCode] = useState('');
  const [newBackupCodes, setNewBackupCodes] = useState<string[]>([]);
  const [newCodesOpen, setNewCodesOpen] = useState(false);

  const startEnroll = useStartEnrollMfa({
    onSuccess: (resp) => {
      const totpResult = resp.totp;
      if (totpResult) {
        setQrUri(totpResult.qrCodeDataUri ?? '');
        setSecret(totpResult.secret ?? '');
        setOpId(resp.operationId ?? '');
        setEnrollBackupCodes(resp.backupCodes ?? []);
        setConfirmCode('');
        setEnrollOpen(true);
      } else {
        message.error(t('mfa.enrollStartFailed'));
      }
    },
    onError: (err: Error) => message.error(err.message || t('mfa.enrollStartFailed')),
  });

  const confirmEnroll = useConfirmEnrollMfa({
    onSuccess: (resp) => {
      if (resp.success) {
        message.success(t('mfa.bindSuccess'));
        closeEnroll();
        queryClient.invalidateQueries({ queryKey: ['mfa-status'] });
        queryClient.invalidateQueries({ queryKey: ['mfa-backup-codes'] });
      } else {
        message.error(t('mfa.bindFailed'));
      }
    },
    onError: (err: Error) => message.error(err.message || t('mfa.bindFailed')),
  });

  const disableMfa = useDisableMfa({
    onSuccess: () => {
      message.success(t('mfa.unbindSuccess'));
      queryClient.invalidateQueries({ queryKey: ['mfa-status'] });
      queryClient.invalidateQueries({ queryKey: ['mfa-backup-codes'] });
    },
    onError: (err: Error) => message.error(err.message || t('mfa.unbindFailed')),
  });

  const generateBackupCodes = useGenerateBackupCodes({
    onSuccess: (resp) => {
      setNewBackupCodes(resp.codes ?? []);
      setNewCodesOpen(true);
      setRegenerateOpen(false);
      setRegenerateCode('');
      queryClient.invalidateQueries({ queryKey: ['mfa-backup-codes'] });
    },
    onError: (err: Error) => {
      console.error('[MFA] regenerate backup codes failed:', err);
      message.error(err.message || t('mfa.regenerateFailed'));
    },
  });

  const handleStartEnroll = () => {
    setSubmitting(true);
    startEnroll.mutate({ method: 'TOTP' });
    setSubmitting(false);
  };

  const handleConfirmEnroll = async () => {
    if (!confirmCode || !opId) return;
    setSubmitting(true);
    try {
      await confirmEnroll.mutateAsync({
        method: 'TOTP',
        operationId: opId,
        totpCode: confirmCode,
      });
    } finally {
      setSubmitting(false);
    }
  };

  function closeEnroll() {
    setEnrollOpen(false);
    setQrUri('');
    setSecret('');
    setOpId('');
    setConfirmCode('');
    setEnrollBackupCodes([]);
  }

  const handleCopyCodes = async (codes: string[]) => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      message.success(t('mfa.backupCodesCopied'));
    } catch (error) {
      console.error('[MFA] copy backup codes failed:', error);
      message.error(t('mfa.backupCodesCopyFailed'));
    }
  };

  const handleDownloadCodes = (codes: string[]) => {
    const blob = new Blob([`${codes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'gowind-mfa-backup-codes.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleRegenerate = async () => {
    const code = regenerateCode.trim();
    if (!code) {
      message.error(t('mfa.regenerateCodeRequired'));
      return;
    }
    try {
      await generateBackupCodes.mutateAsync({ count: 8, totpCode: code });
      message.success(t('mfa.regenerateSuccess'));
    } catch (error) {
      console.error('[MFA] regenerate backup codes failed:', error);
    }
  };

  // P3 step-up：解绑须提供当前有效 TOTP 码——会话被劫持者拿不到 TOTP
  // secret，无法通过验证，封死"解绑→重绑自己的认证器"的持久化路径。
  const unbindCodeRef = useRef<InputRef>(null);

  const handleUnbind = (credentialId: string) => {
    modal.confirm({
      title: t('mfa.unbindConfirmTitle'),
      content: (
        <div>
          <p>{t('mfa.unbindConfirmContent')}</p>
          <Input
            ref={unbindCodeRef}
            placeholder={t('mfa.unbindCodePlaceholder')}
            autoComplete="one-time-code"
          />
        </div>
      ),
      okText: t('mfa.unbind'),
      okType: 'danger',
      cancelText: t('mfa.cancel'),
      onOk: async () => {
        const code = unbindCodeRef.current?.input?.value?.trim() ?? '';
        if (!code) {
          message.error(t('mfa.unbindCodeRequired'));
          return Promise.reject();
        }
        await disableMfa.mutateAsync({
          credentialId: credentialId,
          method: 'TOTP',
          totpCode: code,
        });
        unbindCodeRef.current = null;
      },
    });
  };

  if (isLoading) {
    return <Spin />;
  }

  return (
    <div style={{ maxWidth: 540, marginTop: 32 }}>
      <h3 style={{ marginBottom: 16 }}>{t('mfa.title')}</h3>

      {hasTotp ? (
        <Alert
          type="success"
          showIcon
          message={t('mfa.bound')}
          description={
            <div>
              {enrolledItems
                .filter((m) => m.method === 'TOTP' && m.enabled)
                .map((m) => (
                  <Tag key={m.id} color="green">
                    {t('mfa.totpDevice')} #{m.id}
                  </Tag>
                ))}
              <div style={{ marginTop: 8 }}>
                {t('mfa.remainingBackupCodes')}: <strong>{backupRemaining}</strong>
                {backupStatus?.generatedAt && (
                  <span style={{ marginLeft: 12 }}>
                    {t('mfa.generatedAt')}: {formatTime(backupStatus.generatedAt)}
                  </span>
                )}
              </div>
              <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <Button
                  onClick={() => {
                    setRegenerateCode('');
                    setRegenerateOpen(true);
                  }}
                >
                  {t('mfa.regenerateBackupCodes')}
                </Button>
                {enrolledItems
                  .filter((m) => m.method === 'TOTP' && m.enabled)
                  .map((m) => (
                    <Button
                      key={m.id}
                      danger
                      onClick={() => handleUnbind(m.id as string)}
                      loading={disableMfa.isPending}
                    >
                      {t('mfa.unbind')}
                    </Button>
                  ))}
              </div>
            </div>
          }
        />
      ) : (
        <Alert
          type="warning"
          showIcon
          message={t('mfa.notBound')}
          description={
            <div>
              <p>{t('mfa.bindDesc')}</p>
              <p style={{ margin: '6px 0 10px', fontSize: 12, opacity: 0.85 }}>
                {t('mfa.optionalHint')}
              </p>
              <Button
                type="primary"
                loading={startEnroll.isPending || submitting}
                onClick={handleStartEnroll}
              >
                {t('mfa.startBind')}
              </Button>
            </div>
          }
        />
      )}

      <Modal
        title={t('mfa.bindTitle')}
        open={enrollOpen}
        onCancel={closeEnroll}
        footer={null}
        width={520}
      >
        <div style={{ textAlign: 'center' }}>
          <p>{t('mfa.scanQr')}</p>
          {qrUri && (
            <img src={qrUri} alt="TOTP QR" style={{ width: 220, height: 220, margin: '0 auto' }} />
          )}
          <p style={{ marginTop: 8, wordBreak: 'break-all' }}>
            {t('mfa.manualEntry')}: <code>{secret}</code>
          </p>
          {enrollBackupCodes.length > 0 && (
            <div
              style={{
                margin: '16px 0',
                padding: 12,
                border: '1px solid var(--ant-color-border-secondary)',
                borderRadius: 10,
                textAlign: 'left',
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                {t('mfa.backupCodesTitle')}
              </div>
              <p style={{ fontSize: 12, color: 'var(--ant-color-text-secondary)', marginBottom: 8 }}>
                {t('mfa.backupCodesDesc')}
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 6,
                }}
              >
                {enrollBackupCodes.map((code) => (
                  <code
                    key={code}
                    style={{
                      padding: '5px 8px',
                      borderRadius: 6,
                      background: 'var(--ant-color-fill-quaternary)',
                      textAlign: 'center',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {code}
                  </code>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <Button size="small" onClick={() => handleCopyCodes(enrollBackupCodes)}>
                  {t('mfa.backupCodesCopy')}
                </Button>
                <Button size="small" onClick={() => handleDownloadCodes(enrollBackupCodes)}>
                  {t('mfa.backupCodesDownload')}
                </Button>
              </div>
              <p style={{ fontSize: 12, color: 'var(--ant-color-text-secondary)', margin: '8px 0 0' }}>
                {t('mfa.backupCodesNote')}
              </p>
            </div>
          )}
          <p style={{ marginTop: 16 }}>{t('mfa.enterCode')}</p>
          <Input
            value={confirmCode}
            onChange={(e) => setConfirmCode(e.target.value)}
            placeholder={t('mfa.codePlaceholder')}
            maxLength={6}
            style={{ maxWidth: 200, margin: '0 auto 16px', textAlign: 'center' }}
          />
          <div>
            <Button
              type="primary"
              loading={confirmEnroll.isPending || submitting}
              onClick={handleConfirmEnroll}
            >
              {t('mfa.confirmBind')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        title={t('mfa.regenerateTitle')}
        open={regenerateOpen}
        onCancel={() => {
          setRegenerateOpen(false);
          setRegenerateCode('');
        }}
        onOk={handleRegenerate}
        okText={t('mfa.regenerateSubmit')}
        cancelText={t('mfa.cancel')}
        confirmLoading={generateBackupCodes.isPending}
      >
        <p style={{ marginBottom: 8 }}>{t('mfa.regenerateDesc')}</p>
        <Input
          value={regenerateCode}
          onChange={(e) => setRegenerateCode(e.target.value)}
          placeholder={t('mfa.regenerateCodePlaceholder')}
          maxLength={6}
          autoComplete="one-time-code"
        />
      </Modal>

      <Modal
        title={t('mfa.newBackupCodesTitle')}
        open={newCodesOpen}
        onCancel={() => {
          setNewCodesOpen(false);
          setNewBackupCodes([]);
        }}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => handleCopyCodes(newBackupCodes)}>
              {t('mfa.backupCodesCopy')}
            </Button>
            <Button onClick={() => handleDownloadCodes(newBackupCodes)}>
              {t('mfa.backupCodesDownload')}
            </Button>
            <Button
              type="primary"
              onClick={() => {
                setNewCodesOpen(false);
                setNewBackupCodes([]);
              }}
            >
              {t('mfa.close')}
            </Button>
          </div>
        }
      >
        <p style={{ marginBottom: 8 }}>{t('mfa.newBackupCodesNote')}</p>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 8,
          }}
        >
          {newBackupCodes.map((code) => (
            <code
              key={code}
              style={{
                padding: '6px 8px',
                borderRadius: 6,
                background: 'var(--ant-color-fill-quaternary)',
                textAlign: 'center',
                letterSpacing: '0.04em',
              }}
            >
              {code}
            </code>
          ))}
        </div>
      </Modal>
    </div>
  );
};

export default MfaManagement;
