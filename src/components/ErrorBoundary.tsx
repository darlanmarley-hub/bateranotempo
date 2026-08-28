import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { safeStorage } from '../utils/safeStorage';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in component:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    try {
      safeStorage.setItem('batera_last_visit', Date.now().toString());
    } catch (e) {}
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full min-h-[100dvh] bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 rounded-full bg-amber-500/10 border-2 border-amber-500/40 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
            <AlertTriangle className="w-10 h-10 text-amber-400 animate-pulse" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white mb-3">
            {this.props.fallbackTitle || 'Ops! Algo precisa ser recarregado'}
          </h2>
          <p className="text-zinc-400 text-sm max-w-md mb-8 leading-relaxed">
            Ocorreu uma oscilação na inicialização do aplicativo no seu navegador. Clique abaixo para recarregar com estabilidade.
          </p>
          <button
            onClick={this.handleReset}
            className="bg-amber-500 hover:bg-amber-400 text-black font-black px-8 py-4 rounded-full flex items-center space-x-3 text-sm transition-all transform hover:scale-105 active:scale-95 shadow-xl uppercase tracking-wider cursor-pointer"
          >
            <RefreshCw size={20} />
            <span>Recarregar Aplicativo</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
