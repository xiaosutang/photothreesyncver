import React from 'react';
import { Page } from '../types';
import { AlbumIcon } from './icons/AlbumIcon';
import { TimelineIcon } from './icons/TimelineIcon';
import { StatisticsIcon } from './icons/StatisticsIcon';
import { ProfileIcon } from './icons/ProfileIcon';
import { PlusIcon } from './icons/PlusIcon';

interface BottomNavProps {
    activePage: Page;
    setActivePage: (page: Page) => void;
    onAddClick: () => void;
}

const NavItem: React.FC<{
    icon: React.ReactNode;
    label: string;
    isActive: boolean;
    onClick: () => void;
}> = ({ icon, label, isActive, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 transition-colors duration-200 ${
            isActive
                ? 'bg-app-primary-10 text-[var(--primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
    >
        <span className="[&>svg]:h-[22px] [&>svg]:w-[22px]">{icon}</span>
        <span className="text-[10px] font-medium leading-none">{label}</span>
    </button>
);

const BottomNav: React.FC<BottomNavProps> = ({ activePage, setActivePage, onAddClick }) => {
    return (
        <div
            className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4"
            style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom))' }}
        >
            <nav className="ui-glass pointer-events-auto grid w-full max-w-md grid-cols-5 items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-1.5 py-1.5 shadow-[var(--shadow-float)]">
                <NavItem
                    icon={<AlbumIcon className="h-[22px] w-[22px]" />}
                    label="相册"
                    isActive={activePage === Page.ALBUMS}
                    onClick={() => setActivePage(Page.ALBUMS)}
                />
                <NavItem
                    icon={<TimelineIcon className="h-[22px] w-[22px]" />}
                    label="时间线"
                    isActive={activePage === Page.TIMELINE}
                    onClick={() => setActivePage(Page.TIMELINE)}
                />
                <div className="flex items-center justify-center">
                    <button
                        type="button"
                        onClick={onAddClick}
                        className="flex h-12 w-12 items-center justify-center rounded-full border border-app-primary-30 bg-[var(--card)] text-[var(--primary)] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-app-primary-50"
                        aria-label="添加新媒体"
                    >
                        <PlusIcon className="h-6 w-6" />
                    </button>
                </div>
                <NavItem
                    icon={<StatisticsIcon className="h-[22px] w-[22px]" />}
                    label="统计"
                    isActive={activePage === Page.STATISTICS}
                    onClick={() => setActivePage(Page.STATISTICS)}
                />
                <NavItem
                    icon={<ProfileIcon className="h-[22px] w-[22px]" />}
                    label="我的"
                    isActive={activePage === Page.PROFILE}
                    onClick={() => setActivePage(Page.PROFILE)}
                />
            </nav>
        </div>
    );
};

export default BottomNav;
