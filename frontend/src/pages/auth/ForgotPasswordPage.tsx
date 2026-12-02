import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { HardHat } from 'lucide-react';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/apiClient';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email);
      setMessage(res.message);
      if (res.resetToken) {
        setToken(res.resetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authService.resetPassword({ token, password, confirmPassword });
      setStep('done');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F6F2] p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#D97745] text-white">
            <HardHat className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold text-[#252824]">SiteSure</span>
        </div>

        <div className="ss-card p-6 sm:p-8">
          <h1 className="text-xl font-extrabold text-[#252824]">Password Recovery</h1>

          {error && (
            <div className="mt-4 rounded-md border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
              {error}
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={handleRequest} className="mt-4 space-y-4">
              <p className="text-xs text-[#777B73]">
                Enter your registered work email to generate a password reset token.
              </p>
              <Input
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
              />
              <Button type="submit" loading={loading} className="w-full">
                Request Reset Token
              </Button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleReset} className="mt-4 space-y-4">
              {message && (
                <div className="rounded-md border border-[#CCDEC9] bg-[#EAF0E8] px-3 py-2 text-xs text-[#476B4E]">
                  {message}
                </div>
              )}
              <Input
                label="Reset Token"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <Input
                label="New Password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Input
                label="Confirm New Password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <Button type="submit" loading={loading} className="w-full">
                Reset Password
              </Button>
            </form>
          )}

          {step === 'done' && (
            <div className="mt-4 space-y-4">
              <div className="rounded-md border border-[#CCDEC9] bg-[#EAF0E8] px-3 py-2 text-xs text-[#476B4E]">
                Your password has been updated. You can now sign in.
              </div>
              <Link to="/login" className="block text-center text-sm font-bold text-[#D97745] hover:underline">
                Return to Sign In
              </Link>
            </div>
          )}

          <div className="mt-5 text-center">
            <Link to="/login" className="text-xs font-semibold text-[#777B73] hover:text-[#252824]">
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
