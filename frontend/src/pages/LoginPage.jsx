import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { loginApi } from '../services/api';
import useAuthStore from '../store/authStore';
import { ArrowRight, Eye, EyeOff, LayoutGrid, LockKeyhole, Mail } from 'lucide-react';
import Brand from '../components/Brand';
import apartment from '../assets/apartment.svg';

const schema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

export default function LoginPage() {
  const [visible, setVisible] = useState(false);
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
    <main className="dadu login-page">
      <header><Brand /><span>Quản lý nhà trọ</span></header>
      <div className="login-scene" aria-hidden="true"><img src={apartment} alt="" /></div>
      <section className="login-content">
        <h1>Đăng nhập<svg aria-hidden="true" viewBox="0 0 40 40" width="40" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"><path d="M5 18 10 3M15 23 30 10M20 33l16-3" /></svg></h1>
        <p>Chào mừng bạn trở lại với Dadu!</p>
        <form noValidate onSubmit={handleSubmit(values => mutate(values))}>
          <label htmlFor="email">Email đăng nhập</label>
          <div className="login-input">
            <span><Mail size={18} /></span>
            <input id="email" type="email" autoComplete="username" {...register('email')}
              data-testid="login-email" aria-invalid={!!errors.email} aria-describedby="email-error" />
          </div>
          {errors.email && <p role="alert" id="email-error">{errors.email.message}</p>}
          <label htmlFor="password">Mật khẩu</label>
          <div className="login-input">
            <span><LockKeyhole size={18} /></span>
            <input id="password" type={visible ? 'text' : 'password'} placeholder="••••••••"
              autoComplete="current-password" {...register('password')} data-testid="login-password"
              aria-invalid={!!errors.password} aria-describedby="password-error" />
            <button type="button" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {errors.password && <p role="alert" id="password-error">{errors.password.message}</p>}
          <button className="dadu-pill dark" type="submit" disabled={isPending} data-testid="login-submit">
            {isPending ? 'Đang xác thực…' : 'Đăng nhập'} <ArrowRight size={20} />
          </button>
        </form>
        <Link className="preview-link" to="/preview"><LayoutGrid size={17} />Xem trước trang tổng quan</Link>
      </section>
      <footer>© {new Date().getFullYear()} Dadu</footer>
    </main>
  );
}
