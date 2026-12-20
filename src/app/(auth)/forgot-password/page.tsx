import React from 'react';
import { ForgotPasswordClient } from '@/components/auth/ForgotPasswordClient';

export const metadata = {
  title: 'Forgot Password',
  description: 'Request a password reset link for your HERO account.',
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}
