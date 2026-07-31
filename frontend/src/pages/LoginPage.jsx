import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { loginApi } from '../services/api';
import useAuthStore from '../store/authStore';
import { Home, Lock, Mail } from 'lucide-react';
import loginBanner from '../assets/login_banner.png';

const schema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

export default function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema) });

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => loginApi(data),
    onSuccess: (res) => {
      setAuth(res.data.accessToken, res.data.refreshToken, res.data.user);
      navigate('/dashboard');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Đăng nhập thất bại'),
  });

  return (
    <div className="min-h-screen flex bg-white text-ink w-full font-sans">
      {/* Left Column - Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 lg:w-1/2 relative bg-white">
        <div className="w-full max-w-md relative z-10 space-y-8">
          {/* Logo & Heading */}
          <div className="text-left space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-teal-50 text-teal-600 rounded-xl border border-teal-100 shadow-xs">
              <Home size={24} className="text-teal-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-ink tracking-tight">Quản Lý Nhà Trọ Dadu</h1>
              <p className="text-mutedText text-xs mt-1">Hệ thống vận hành minh bạch và chuyên nghiệp</p>
            </div>
          </div>

          {/* Form Card */}
          <div className="bg-white rounded-xl border border-hairline p-6 sm:p-8 w-full shadow-airbnb">
            <form onSubmit={handleSubmit(mutate)} className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-mutedText">Email đăng nhập</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mutedText" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    {...register('email')}
                    data-testid="login-email"
                    className="w-full pl-10 pr-4 py-2.5 border border-hairline rounded-lg text-sm text-ink focus:border-teal-600 focus:ring-1 focus:ring-teal-600 outline-none transition-all font-normal bg-white"
                  />
                </div>
                {errors.email && <p className="text-rose-600 text-xs mt-1">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-mutedText">Mật khẩu</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mutedText" />
                  <input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    {...register('password')}
                    data-testid="login-password"
                    className="w-full pl-10 pr-4 py-2.5 border border-hairline rounded-lg text-sm text-ink focus:border-teal-600 focus:ring-1 focus:ring-teal-600 outline-none transition-all font-normal bg-white"
                  />
                </div>
                {errors.password && <p className="text-rose-600 text-xs mt-1">{errors.password.message}</p>}
              </div>

              <button
                type="submit"
                disabled={isPending}
                data-testid="login-submit"
                className="w-full py-3 bg-teal-600 hover:bg-teal-700 active:scale-[0.98] text-white font-semibold rounded-lg text-sm shadow-xs transition-all duration-200 disabled:opacity-60 mt-2"
              >
                {isPending ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống'}
              </button>
            </form>
          </div>

          <div className="text-center">
            <p className="text-xs text-mutedText">© 2026 Quản Lý Nhà Trọ. All rights reserved.</p>
          </div>
        </div>
      </div>

      {/* Right Column - Realistic Photography Banner */}
      <div className="hidden lg:flex flex-1 relative bg-surface-soft border-l border-hairline items-center justify-center p-8 overflow-hidden">
        <div className="relative w-full max-w-xl aspect-[4/3] rounded-2xl overflow-hidden shadow-airbnb-hover border border-hairline group">
          <img
            src={loginBanner}
            alt="Hiện đại & Tiện nghi"
            className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700 ease-out"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex flex-col justify-end p-6 text-white">
            <h2 className="text-xl font-bold tracking-tight">Nhà Trọ Dadu 🌿</h2>
          </div>
        </div>
      </div>
    </div>
  );
}
