import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Системийн алдаа гарлаа.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Өгөгдөл ачаалах үед саатал гарлаа. Та дахин ачаална уу.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error?.includes('Missing or insufficient permissions')) {
          friendly =
            'Хандалтын эрх хүрэлцэхгүй байна. Админ эрхээр нэвтэрсэн эсэх эсвэл нэвтрэх кодоо шалгана уу.';
        } else if (parsed?.error?.includes('Quota exceeded')) {
          friendly = 'Өнөөдрийн Firestore үнэгүй ашиглалтын хязгаар дүүрсэн байна.';
        }
      } catch {
        // Non-JSON error message
      }

      return (
        <div className="min-h-screen bg-[#F8FAFC] text-[#172033] flex items-center justify-center p-6">
          <div className="max-w-lg w-full arena-card rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[#172033] mb-2">Холболтын алдаа илэрлээ</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-gradient-primary font-semibold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Хуудас дахин ачаалах
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
