import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { HardHat } from 'lucide-react';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    companyName: z.string().trim().min(2, 'Company name must be at least 2 characters'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterForm) => {
    setServerError('');
    try {
      const data = await authService.register(values);
      setSession(data.user, data.organization);
      navigate('/dashboard?onboarding=1');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Registration failed'));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F6F2] p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#D97745] text-white">
            <HardHat className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-[#252824]">SiteSure</span>
        </div>

        <div className="ss-card p-6 sm:p-8">
          <h1 className="text-xl font-extrabold text-[#252824]">Create Organization Workspace</h1>
          <p className="mt-1 text-xs text-[#777B73]">
            Register your construction firm and start as Company Admin.
          </p>

          {serverError && (
            <div className="mt-4 rounded-md border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs font-medium text-[#A2463A]">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <Input
              label="Full Name"
              placeholder="e.g. Tariq Mahmood"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              label="Company / Organization Name"
              placeholder="e.g. Chenab Civil Contractors"
              error={errors.companyName?.message}
              {...register('companyName')}
            />
            <Input
              label="Work Email"
              type="email"
              placeholder="admin@company.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              placeholder="Minimum 8 characters"
              error={errors.password?.message}
              {...register('password')}
            />
            <Input
              label="Confirm Password"
              type="password"
              placeholder="Re-enter password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
              Create Workspace
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[#777B73]">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-[#D97745] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
