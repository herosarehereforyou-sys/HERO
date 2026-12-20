import React from 'react';
import { ResetPasswordClient } from '@/components/auth/ResetPasswordClient';

export const metadata = {
  title: 'Set New Password',
  description: 'Choose a new password for your HERO account.',
};

export default function ResetPasswordPage() {
  return <ResetPasswordClient />;
}
