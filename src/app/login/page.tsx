'use client';

import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { useLoginMutation } from '@/api/auth';
import { useHydratedAdminSession } from '@/components/layout/Authentication';
import { loginErrorMessage } from '@/lib/loginErrors';
import { safeNextPath } from '@/lib/navigation';
import type { AdminLoginInput } from '@/shared';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const loginMutation = useLoginMutation();
  const [error, setError] = useState<string | null>(null);
  const { hydrated, isAdmin } = useHydratedAdminSession();

  // QA 2026-11-02: an already signed-in admin is sent on, not shown the form.
  useEffect(() => {
    if (hydrated && isAdmin) router.replace(safeNextPath(params.get('next')));
  }, [hydrated, isAdmin, params, router]);

  const onFinish = async (values: AdminLoginInput) => {
    setError(null);
    try {
      await loginMutation.mutateAsync(values);
      router.replace(safeNextPath(params.get('next')));
    } catch (e: unknown) {
      setError(loginErrorMessage(e));
    }
  };

  return (
    <Card className="w-full max-w-sm shadow-md">
      <Typography.Title level={4} className="!mb-1">
        ON-SET Back-office
      </Typography.Title>
      <Typography.Paragraph type="secondary" className="!mb-6">
        Sign in with your admin email and password.
      </Typography.Paragraph>
      {error && (
        <Alert type="error" showIcon title={error} className="!mb-4" data-testid="login-error" />
      )}
      <Form<AdminLoginInput> layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          name="email"
          label="Email"
          rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}
        >
          <Input prefix={<MailOutlined />} autoComplete="username" autoFocus />
        </Form.Item>
        <Form.Item
          name="password"
          label="Password"
          rules={[{ required: true, message: 'Enter your password' }]}
        >
          <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loginMutation.isPending}>
          Sign in
        </Button>
      </Form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-100 p-4 dark:bg-neutral-900">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
