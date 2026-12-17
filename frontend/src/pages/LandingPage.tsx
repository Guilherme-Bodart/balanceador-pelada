import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/authService';
import { Button } from '../components/common/Button';
import { AntigravityBackground } from '../components/ui/AntigravityBackground';
import {
  Trophy,
  Shield,
  Users,
  Award,
  EyeOff as EyeOffIcon,
  LogIn,
  UserPlus,
  KeyRound,
  Ticket,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  UserCheck,
} from 'lucide-react';

type AuthMode = 'login' | 'register' | 'forgot';

const SUGGESTED_QUESTIONS = [
  'Qual o nome do seu primeiro animal de estimação?',
  'Qual o nome do seu time do coração?',
  'Em que cidade você nasceu?',
  'Qual o apelido que te chamavam na escola?',
  'Qual o nome da sua mãe?',
];

export const LandingPage: React.FC = () => {
  const { login, register, pendingInviteCode } = useAuth();
  const [mode, setMode] = useState<AuthMode>(pendingInviteCode ? 'register' : 'login');

  // Login
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Cadastro
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regQuestion, setRegQuestion] = useState(SUGGESTED_QUESTIONS[0]);
  const [regAnswer, setRegAnswer] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);

  // Esqueci minha senha
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotQuestion, setForgotQuestion] = useState<string | null>(null);
  const [forgotAnswer, setForgotAnswer] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      setIsSubmitting(true);
      await login(loginUsername, loginPassword);
    } catch (err: any) {
      setErrorMsg(err.message || 'Não foi possível entrar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('As senhas digitadas não coincidem.');
      return;
    }
    try {
      setIsSubmitting(true);
      await register({
        displayName: regDisplayName,
        username: regUsername,
        password: regPassword,
        confirmPassword: regConfirmPassword,
        securityQuestion: regQuestion,
        securityAnswer: regAnswer,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao criar conta.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLookupQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      setIsSubmitting(true);
      const data = await authService.getForgotPasswordQuestion(forgotUsername);
      setForgotUsername(data.username);
      setForgotQuestion(data.securityQuestion);
    } catch (err: any) {
      setErrorMsg(err.message || 'Usuário não encontrado.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (forgotNewPassword !== forgotConfirmPassword) {
      setErrorMsg('A confirmação da nova senha não confere.');
      return;
    }
    try {
      setIsSubmitting(true);
      const res = await authService.resetPasswordWithQuestion({
        username: forgotUsername,
        securityAnswer: forgotAnswer,
        newPassword: forgotNewPassword,
        confirmPassword: forgotConfirmPassword,
      });
      setSuccessMsg(res.message);
      setLoginUsername(forgotUsername);
      setForgotQuestion(null);
      setForgotAnswer('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setMode('login');
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao redefinir senha.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <AntigravityBackground />
      <div className="relative z-10 min-h-screen flex flex-col justify-center px-4 py-8 sm:py-12 max-w-5xl mx-auto">
      {/* Banner de Convite Detectado */}
      {pendingInviteCode && (
        <div className="mb-6 p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 flex items-center justify-center gap-2.5 text-xs sm:text-sm shadow-lg">
          <Ticket className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>
            Você recebeu um convite (<strong className="font-mono text-white">{pendingInviteCode}</strong>)! Crie sua conta ou faça login abaixo para entrar na pelada.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* ================= COLUNA ESQUERDA: APRESENTAÇÃO DO APP ================= */}
        <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
            <Trophy className="w-4 h-4 text-emerald-400" />
            <span>SORTEADOR PRO • PELADAS PRIVADAS</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
            Times equilibrados,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-lime-300">
              sem panelinha
            </span>{' '}
            na sua pelada.
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
            Cada grupo de futebol tem seu próprio elenco fechado por convite. A galera avalia uns aos outros e o algoritmo monta times justos automaticamente.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-left">
            <div className="glass-panel rounded-2xl p-3.5 border border-slate-800/90 space-y-1">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                <Users className="w-4 h-4" />
                <span>Crie sua Pelada</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Monte seu grupo privado em segundos, convide os amigos e organize tudo em um só lugar.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-3.5 border border-slate-800/90 space-y-1">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                <Award className="w-4 h-4" />
                <span>Pontuação do Jogador</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Seja o craque do time, evolua seu Rank a cada rodada e mostre pra todo mundo.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-3.5 border border-slate-800/90 space-y-1">
              <div className="flex items-center gap-2 text-sky-400 font-bold text-xs">
                <UserCheck className="w-4 h-4" />
                <span>Crie seu Perfil de Jogador</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Personalize seu escudo, escolha sua posição e acompanhe sua evolução na pelada.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-3.5 border border-slate-800/90 space-y-1">
              <div className="flex items-center gap-2 text-purple-400 font-bold text-xs">
                <EyeOffIcon className="w-4 h-4" />
                <span>Votação Anônima</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Dê a nota pros seus colegas sem treta — votos 100% sigilosos que equilibram o jogo.
              </p>
            </div>
          </div>
        </div>

        {/* ================= COLUNA DIREITA: CARD DE LOGIN / CADASTRO ================= */}
        <div className="lg:col-span-6">
          <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-slate-800 shadow-2xl space-y-5">
            {/* Abas Entrar / Criar Conta */}
            {mode !== 'forgot' ? (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-950/90 border border-slate-800">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    mode === 'login'
                      ? 'bg-emerald-500 text-slate-950 shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  <span>Entrar</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    mode === 'register'
                      ? 'bg-emerald-500 text-slate-950 shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Criar Conta</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <h2 className="text-sm font-bold text-white">Recuperar Senha</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotQuestion(null);
                    switchMode('login');
                  }}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar</span>
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <span>⚠️</span>
                <span className="flex-1">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="flex-1">{successMsg}</span>
              </div>
            )}

            {/* FORMULÁRIO DE LOGIN */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Usuário
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Ex: joao.silva"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-300">Senha</label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold"
                    >
                      Esqueci minha senha
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      placeholder="Digite sua senha..."
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-4 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                      tabIndex={-1}
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="glow"
                  size="lg"
                  className="w-full rounded-2xl"
                  isLoading={isSubmitting}
                  leftIcon={<LogIn className="w-4 h-4" />}
                >
                  Entrar no Sorteador
                </Button>
              </form>
            )}

            {/* FORMULÁRIO DE CADASTRO */}
            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Seu Nome / Apelido *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Joãozinho"
                      value={regDisplayName}
                      onChange={(e) => setRegDisplayName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Usuário para Login *
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      placeholder="Ex: joao10 (sem espaços)"
                      value={regUsername}
                      onChange={(e) =>
                        setRegUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))
                      }
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Senha (mín. 6) *
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        placeholder="••••••"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-3.5 pr-9 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                        tabIndex={-1}
                      >
                        {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Confirmar Senha *
                    </label>
                    <input
                      type={showRegPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="••••••"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      className={`w-full bg-slate-950 border rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none ${
                        regConfirmPassword && regPassword !== regConfirmPassword
                          ? 'border-rose-500'
                          : 'border-slate-700/80 focus:border-emerald-500'
                      }`}
                    />
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Pergunta Secreta (para recuperar senha depois)</span>
                  </div>

                  <select
                    value={SUGGESTED_QUESTIONS.includes(regQuestion) ? regQuestion : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setRegQuestion('');
                      } else {
                        setRegQuestion(e.target.value);
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                    <option value="__custom__">Escrever minha própria pergunta...</option>
                  </select>

                  {!SUGGESTED_QUESTIONS.includes(regQuestion) && (
                    <input
                      type="text"
                      required
                      minLength={5}
                      placeholder="Digite sua pergunta secreta..."
                      value={regQuestion}
                      onChange={(e) => setRegQuestion(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  )}

                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Sua resposta secreta..."
                    value={regAnswer}
                    onChange={(e) => setRegAnswer(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <Button
                  type="submit"
                  variant="glow"
                  size="lg"
                  className="w-full rounded-2xl"
                  isLoading={isSubmitting}
                  leftIcon={<UserPlus className="w-4 h-4" />}
                >
                  Criar Minha Conta
                </Button>
              </form>
            )}

            {/* FORMULÁRIO ESQUECI MINHA SENHA */}
            {mode === 'forgot' && !forgotQuestion && (
              <form onSubmit={handleLookupQuestion} className="space-y-4">
                <p className="text-xs text-slate-300">
                  Digite seu nome de usuário para exibirmos a sua pergunta secreta de recuperação:
                </p>
                <input
                  type="text"
                  required
                  placeholder="Ex: joao10"
                  value={forgotUsername}
                  onChange={(e) => setForgotUsername(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full rounded-2xl"
                  isLoading={isSubmitting}
                >
                  Buscar Pergunta Secreta
                </Button>
              </form>
            )}

            {mode === 'forgot' && forgotQuestion && (
              <form onSubmit={handleResetPassword} className="space-y-3.5">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
                  <span className="text-amber-400 font-bold block mb-0.5">
                    Pergunta de @{forgotUsername}:
                  </span>
                  <span className="text-white font-semibold">{forgotQuestion}</span>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Resposta Secreta
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Digite sua resposta..."
                    value={forgotAnswer}
                    onChange={(e) => setForgotAnswer(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Nova Senha (mín. 6)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="••••••"
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Confirmar Nova Senha
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="••••••"
                      value={forgotConfirmPassword}
                      onChange={(e) => setForgotConfirmPassword(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="glow"
                  size="lg"
                  className="w-full rounded-2xl"
                  isLoading={isSubmitting}
                >
                  Redefinir Senha
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  );
};
