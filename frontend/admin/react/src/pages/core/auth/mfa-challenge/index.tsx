import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { App, Button, Form, Input, Segmented } from 'antd';
import { KeyOutlined, SafetyOutlined } from '@ant-design/icons';
import { useAuthStore } from '@go-wind/admin-react';
import { useSearchParams } from 'react-router-dom';

const MfaChallenge: React.FC = () => {
  const { t } = useTranslation('auth');
  const { t: tMfa } = useTranslation('mfa');
  const [form] = Form.useForm();
  const [mode, setMode] = useState<'totp' | 'backup'>('totp');
  const { completeMfaChallenge, loginLoading, mfaOperationId } = useAuthStore();
  const { message } = App.useApp();
  const [submitting, setSubmitting] = useState(false);
  const [searchParams] = useSearchParams();

  // 退出 MFA 挑战：清状态并回登录页
  const cancelMfa = () => {
    useAuthStore.setState({ mfaOperationId: null });
    window.location.href = '/auth/login';
  };

  const handleSubmit = async (values: { code: string }) => {
    if (!mfaOperationId) {
      message.error(t('mfaNotRequired'));
      window.location.href = '/auth/login';
      return;
    }
    setSubmitting(true);
    // 验证成功后回到进入登录流程前的原目标页（由登录 store 整页跳转时透传）
    const redirect = searchParams.get('redirect') || '';
    const safeRedirect =
      typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
        ? redirect
        : '';
    try {
      // 有 redirect 才传 onSuccess（覆盖默认 homePath 跳转）；
      // 空时传 undefined，走 store 默认的 homePath 跳转
      await completeMfaChallenge(
        values.code.trim(),
        safeRedirect ? () => { window.location.href = safeRedirect; } : undefined,
      );
    } catch (error: any) {
      message.error(error?.message || t('mfaVerifyFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[420px]">
      <div className="mb-8">
        <h2 className="mb-2.5 text-[32px] font-extrabold tracking-[-0.5px] text-[color:var(--ant-color-text)]">
          {t('mfaChallengeTitle')}
        </h2>
        <p className="text-[15px] leading-relaxed text-[color:var(--gowind-secondary-text)]">
          {t('mfaChallengeDesc')}
        </p>
      </div>

      <div className="rounded-3xl border border-solid border-[color:var(--ant-color-border-secondary)] bg-[color:var(--ant-color-bg-container)] p-8 shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
        <div className="mb-4 flex justify-center">
          <Segmented
            value={mode}
            onChange={(value) => {
              setMode(value as 'totp' | 'backup');
              form.resetFields();
            }}
            options={[
              { label: tMfa('totpMode'), value: 'totp' },
              { label: tMfa('backupMode'), value: 'backup' },
            ]}
          />
        </div>
        <Form form={form} name="mfa-challenge" onFinish={handleSubmit} size="large">
          <p className="mb-4 text-center text-xs text-[color:var(--gowind-secondary-text)]">
            {mode === 'totp' ? t('mfaChallengeDesc') : tMfa('backupDesc')}
          </p>
          <Form.Item
            name="code"
            rules={
              mode === 'totp'
                ? [
                    { required: true, message: t('mfaCodeRequired') },
                    { pattern: /^\d{6}$/, message: t('mfaCodeFormatError') },
                  ]
                : [
                    { required: true, message: tMfa('backupCodeRequired') },
                    { min: 8, message: tMfa('backupCodeFormatError') },
                  ]
            }
          >
            <Input
              prefix={mode === 'totp' ? <SafetyOutlined /> : <KeyOutlined />}
              aria-label={mode === 'totp' ? t('mfaCodeLabel') : tMfa('backupCodeLabel')}
              placeholder={mode === 'totp' ? t('mfaCodePlaceholder') : tMfa('backupCodePlaceholder')}
              autoComplete={mode === 'totp' ? 'one-time-code' : 'off'}
              inputMode={mode === 'totp' ? 'numeric' : 'text'}
              maxLength={mode === 'totp' ? 6 : 16}
            />
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={submitting || loginLoading}
            >
              {t('mfaVerify')}
            </Button>
          </Form.Item>
          <Form.Item className="!mb-0">
            <Button block onClick={cancelMfa}>
              {t('mfaCancel')}
            </Button>
          </Form.Item>
        </Form>
      </div>
    </div>
  );
};

export default MfaChallenge;
