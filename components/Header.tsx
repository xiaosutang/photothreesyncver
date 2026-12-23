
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
        <header className="sticky top-0 z-40 flex items-center justify-between h-16 px-4 bg-app-background-90 border-b border-[var(--border)]">
            <div className="flex items-center flex-1 min-w-0 mr-2">
                {showBackButton && (
                    <button onClick={onBack} className="mr-2 p-2 rounded-full hover:bg-[var(--background-alt)] transition-colors flex-shrink-0">
                        <BackIcon className="w-6 h-6 text-[var(--text-primary)]" />
                    </button>
                )}
                <h1 className="text-xl font-bold truncate text-[var(--text-primary)]">{title}</h1>
            </div>
            <div className="flex items-center space-x-1 flex-shrink-0">
                {actions}
            </div>
        </header>
    );
};

export default Header;
