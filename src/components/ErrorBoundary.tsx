import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full min-h-[300px] bg-zinc-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center text-center shadow-2xl my-6">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-amber-400" />
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white mb-2">
            {this.props.fallbackTitle || 'Ops! Algo não carregou como esperado'}
          </h3>
          <p className="text-zinc-400 text-sm max-w-md mb-6">
            Ocorreu uma falha ao exibir a mídia. Você pode recarregar esta área com um clique.
          </p>
          <button
            onClick={this.handleReset}
            className="bg-amber-500 hover:bg-amber-400 text-black font-black px-6 py-3 rounded-full flex items-center space-x-2 text-sm transition-all transform hover:scale-105 active:scale-95 shadow-lg uppercase tracking-wider cursor-pointer"
          >
            <RefreshCw size={18} />
            <span>Recarregar Área</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
