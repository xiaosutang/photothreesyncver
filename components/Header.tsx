import React from 'react';

interface HeaderProps {
    title: string;
    showBackButton?: boolean;
    onBack?: () => void;
    actions?: React.ReactNode;
}

const BackIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
    </svg>
);

const Header: React.FC<HeaderProps> = ({ title, showBackButton, onBack, actions }) => {
    return (
        <header className="ui-glass sticky top-0 z-40 border-b border-[var(--border)]" style={{ paddingTop: 'var(--safe-top)' }}>
            <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    {showBackButton && (
                        <button
                            type="button"
                            onClick={onBack}
                            className="ui-icon-btn -ml-1.5"
                            aria-label="返回"
                        >
                            <BackIcon className="h-5 w-5" />
                        </button>
                    )}
                    <h1 className="truncate text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">{title}</h1>
                </div>
                <div className="flex flex-shrink-0 items-center gap-0.5">
                    {actions}
                </div>
            </div>
        </header>
    );
};

export default Header;
