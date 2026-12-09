import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#1A2029] text-[#F5E8DD] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#252D3A] border border-[#374254] rounded-xl p-8 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#F5E8DD]">
              Đã xảy ra gián đoạn
            </h1>
            <p className="text-sm text-[#B5C0D0] leading-relaxed">
              Ứng dụng gặp lỗi khi xử lý dữ liệu. Bạn có thể tải lại trang để tiếp tục phiên trải bài.
            </p>
            <div className="bg-[#7A4652]/30 border border-[#EED3D9]/40 rounded-lg p-3 text-xs font-mono text-[#EED3D9] break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#EED3D9] text-[#1A2029] text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
