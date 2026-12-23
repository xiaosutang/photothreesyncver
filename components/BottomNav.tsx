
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
    // onSearchClick removed
}

const NavItem: React.FC<{
    icon: React.ReactNode;
    label: string;
    isActive: boolean;
    onClick: () => void;
}> = ({ icon, label, isActive, onClick }) => (
    <button onClick={onClick} className={`flex flex-col items-center justify-center w-full pt-2 pb-1 transition-colors duration-200 ${isActive ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--primary)]'}`}>
        {icon}
        <span className="text-xs mt-1 font-medium">{label}</span>
    </button>
);

const BottomNav: React.FC<BottomNavProps> = ({ activePage, setActivePage, onAddClick }) => {
    return (
        <div className="fixed bottom-0 left-0 right-0 h-20 z-50">
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-app-card-90 border-t border-[var(--border)] flex items-center justify-around">
                <NavItem
                    icon={<AlbumIcon className="w-6 h-6" />}
                    label="相册"
                    isActive={activePage === Page.ALBUMS}
                    onClick={() => setActivePage(Page.ALBUMS)}
                />
                <NavItem
                    icon={<TimelineIcon className="w-6 h-6" />}
                    label="时间线"
                    isActive={activePage === Page.TIMELINE}
                    onClick={() => setActivePage(Page.TIMELINE)}
                />
                <div className="w-16"></div> 
                <NavItem
                    icon={<StatisticsIcon className="w-6 h-6" />}
                    label="统计"
                    isActive={activePage === Page.STATISTICS}
                    onClick={() => setActivePage(Page.STATISTICS)}
                />
                <NavItem
                    icon={<ProfileIcon className="w-6 h-6" />}
                    label="我的"
                    isActive={activePage === Page.PROFILE}
                    onClick={() => setActivePage(Page.PROFILE)}
                />
            </div>
            
            {/* Add Button */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2">
                <button
                    onClick={onAddClick}
                    className="w-16 h-16 bg-gradient-to-br from-[var(--primary)] to-blue-600 rounded-full flex items-center justify-center text-white shadow-lg shadow-blue-500/30 hover:opacity-90 transition-all transform hover:scale-110 focus:outline-none focus:ring-4 focus:ring-app-primary-50"
                    aria-label="添加新相册"
                >
                    <PlusIcon className="w-8 h-8" />
                </button>
            </div>
        </div>
    );
};

export default BottomNav;
