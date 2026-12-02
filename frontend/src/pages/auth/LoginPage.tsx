import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { HardHat, ShieldCheck } from 'lucide-react';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Company Admin', email: 'admin@sitesure.dev' },
  { label: 'Project Manager', email: 'pm@sitesure.dev' },
  { label: 'Site Engineer', email: 'engineer@sitesure.dev' },
  { label: 'Supervisor', email: 'supervisor@sitesure.dev' },
  { label: 'Field Worker', email: 'worker@sitesure.dev' },
  { label: 'Subcontractor', email: 'subcontractor@sitesure.dev' },
];

export const LoginPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    setServerError('');
    try {
      const data = await authService.login(values);
      setSession(data.user, data.organization);
      navigate('/dashboard');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Invalid credentials'));
    }
  };

  const fillDemo = (email: string) => {
    setValue('email', email);
    setValue('password', 'Password123!');
  };

  return (
    <div className="flex min-h-screen bg-[#F6F6F2]">
      <div className="hidden lg:flex lg:w-[44%] flex-col justify-between border-r border-[#E8E8E2] bg-white p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#D97745] text-white">
            <HardHat className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight text-[#252824]">SiteSure</div>
            <div className="text-xs font-medium text-[#777B73]">Construction Control Platform</div>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <span className="inline-block rounded border border-[#E8CFC0] bg-[#F8EDE5] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#A05B2E]">
            B2B Field Operations & Quality Assurance
          </span>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#252824]">
            Every Project. Every Detail. Under Control.
          </h1>
          <p className="text-sm leading-relaxed text-[#777B73]">
            Replace scattered chats, spreadsheets, and paper checklists with an auditable workspace
            for construction projects, tasks, inspections, and defect verification.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-lg border border-[#E8E8E2] bg-[#F6F6F2] p-3.5">
              <div className="text-xs font-bold text-[#252824]">Auditable Defect Flow</div>
              <div className="mt-1 text-[11px] text-[#777B73]">
                8-state lifecycle with photo evidence and separation of verification duties.
              </div>
            </div>
            <div className="rounded-lg border border-[#E8E8E2] bg-[#F6F6F2] p-3.5">
              <div className="text-xs font-bold text-[#252824]">6-Role Access Control</div>
              <div className="mt-1 text-[11px] text-[#777B73]">
                Strict organization isolation from Company Admin down to Subcontractors.
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#777B73]">
          <ShieldCheck className="h-4 w-4 text-[#657B63]" />
          <span>Role-based security &amp; UTC audit trails enabled</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#D97745] text-white">
              <HardHat className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold text-[#252824]">SiteSure</span>
          </div>

          <div className="ss-card p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-[#252824]">Sign in to your workspace</h2>
            <p className="mt-1 text-xs text-[#777B73]">
              Enter your organization credentials to continue.
            </p>

            {serverError && (
              <div className="mt-4 rounded-md border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs font-medium text-[#A2463A]">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <Input
                label="Work Email"
                type="email"
                placeholder="name@company.com"
                error={errors.email?.message}
                {...register('email')}
              />
              <div>
                <Input
                  label="Password"
                  type="password"
                  placeholder="••••••••"
                  error={errors.password?.message}
                  {...register('password')}
                />
                <div className="mt-1.5 text-right">
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#D97745] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Sign In
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-[#777B73]">
              Setting up a new construction company?{' '}
              <Link to="/register" className="font-bold text-[#D97745] hover:underline">
                Register Organization
              </Link>
            </p>
          </div>

          <div className="ss-card p-4">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#777B73]">
              Development Demo Accounts (Password: Password123!)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="rounded border border-[#E8E8E2] bg-[#F6F6F2] px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#252824] hover:border-[#D97745] hover:bg-[#F8EDE5] transition-colors"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
