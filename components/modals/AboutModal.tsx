
import React, { useState } from 'react';
import { CloseIcon } from '../icons/CloseIcon';

interface AboutModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
    const [showLogs, setShowLogs] = useState(false);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto animate-scale-in custom-scrollbar" onClick={e => e.stopPropagation()}>
                <div className="sticky top-0 bg-[var(--card)] flex justify-between items-center p-4 border-b border-[var(--border)] z-10">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">帮助与信息</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                <div className="p-6 space-y-6">
                    {/* App Info */}
                    <div className="text-center border-b border-[var(--border)] pb-6">
                        <img src="/icon.png" alt="Logo" className="w-20 h-20 mx-auto rounded-2xl shadow-lg mb-3" />
                        <h3 className="text-xl font-bold text-[var(--text-primary)]">回忆之廊</h3>
                        <p className="text-sm text-[var(--text-secondary)]">Version 2.3.0 (Reliability Update)</p>
                    </div>

                    {/* Tutorial - Always Visible */}
                    <section>
                         <h4 className="font-bold text-[var(--primary)] mb-3 flex items-center">
                            <span className="w-1.5 h-6 bg-[var(--primary)] rounded-full mr-2"></span>
                            快速上手指南
                        </h4>
                        <div className="bg-[var(--background-alt)] p-4 rounded-lg space-y-3 text-sm text-[var(--text-primary)]">
                            <p><strong>1. 签到日历：</strong> “统计”页新增了签到日历，记录您的每一次坚持！</p>
                            <p><strong>2. 等级系统：</strong> 每日签到、上传图片都能获得经验值，看看你能升到多少级！</p>
                             <p><strong>3. 独立视图：</strong> 现在每个相册都会记住你为它设置的浏览方式（网格或时间线）和大小。</p>
                            <p><strong>4. 手势操作：</strong> 双击或双指捏合可缩放图片，旋转按钮能让竖图铺满屏幕。</p>
                            <p><strong>5. 豪华 UI：</strong> “我的”页面中可以开启，体验流光背景和磨砂玻璃质感。</p>
                        </div>
                    </section>
                    
                    {/* Toggle Logs Button */}
                    <div className="pt-2">
                        <button 
                            onClick={() => setShowLogs(!showLogs)}
                            className="w-full py-3 bg-slate-100 dark:bg-slate-700 text-[var(--text-primary)] rounded-lg font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors flex items-center justify-center space-x-2"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className={`w-5 h-5 transition-transform duration-200 ${showLogs ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                            <span>{showLogs ? '收起更新日志' : '查看历史更新日志'}</span>
                        </button>
                    </div>

                    {/* Changelogs - Hidden by default */}
                    {showLogs && (
                        <div className="animate-fade-in space-y-6 pt-2">
                            <section>
                                <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-2 text-sm">
                                    2026-12-9
                                </h4>
                                <div className="text-sm text-[var(--text-secondary)] bg-[var(--background-alt)] p-3 rounded-md">
                                    <ul className="list-disc list-inside space-y-1">
                                        <li><strong>【新增】</strong>回收站：删除的相册和媒体保留 30 天，可恢复或永久删除，过期自动清理。</li>
                                        <li><strong>【新增】</strong>数据管理可选择备份包含 WebDAV 地址、用户名、文件名和代理（密码始终不导出）。</li>
                                        <li><strong>【优化】</strong>打开相册、时间线或空间时立即加载当前页图片，并预取下一页，切到其他标签页再回来更快。</li>
                                        <li><strong>【修复】</strong>PWA 构建、离线壳缓存和本地图标，样式不再依赖 CDN。</li>
                                        <li><strong>【修复】</strong>备份导入校验与失败回滚，坏数据导致的白屏可通过恢复页导出数据。</li>
                                        <li><strong>【修复】</strong>主题/封面设置即时生效，恢复单张删除，修正筛选排序、日期范围、批量导入相册等问题。</li>
                                        <li><strong>【优化】</strong>签到与统计统一使用本地日期；头像上传自动压缩；WebDAV 密码仅保存在当前会话。</li>
                                        <li>版本升级至 v2.3.0。</li>
                                    </ul>
                                </div>
                            </section>

                             {/* Changelog Newest */}
                            <section>
                                <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-2 text-sm">
                                    2026-1-25
                                </h4>
                                <div className="text-sm text-[var(--text-secondary)] bg-[var(--background-alt)] p-3 rounded-md">
                                    <ul className="list-disc list-inside space-y-1">
                                        <li><strong>【新增】签到日历！</strong>现在可以直观地查看您的签到记录和连续天数。</li>
                                        <li><strong>【优化】</strong>经验值记录现在可以折叠，界面更整洁。</li>
                                        <li><strong>【修复】</strong>每日签到现在每天只能成功签到一次。</li>
                                        <li>版本升级至 v2.2.1。</li>
                                    </ul>
                                </div>
                            </section>
                            
                            <section>
                                <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-2 text-sm">
                                    2026-1-24
                                </h4>
                                <div className="text-sm text-[var(--text-secondary)] bg-[var(--background-alt)] p-3 rounded-md">
                                    <ul className="list-disc list-inside space-y-1">
                                        <li><strong>【新增】签到等级系统！</strong>现在可以通过每日任务获取经验值并升级。</li>
                                        <li><strong>【新增】</strong>每个相册现在会独立保存自己的视图设置（网格/时间线/大小）。</li>
                                        <li><strong>【新增】</strong>时间线视图现在也支持调整网格大小。</li>
                                        <li><strong>【修复】</strong>修复了相册内点击时间线按钮后，该按钮会消失的bug。</li>
                                    </ul>
                                </div>
                            </section>

                             {/* Changelog Late Evening */}
                            <section>
                                <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-2 text-sm">
                                    2026-1-23 晚上
                                </h4>
                                <div className="text-sm text-[var(--text-secondary)] bg-[var(--background-alt)] p-3 rounded-md">
                                    <ul className="list-disc list-inside space-y-1">
                                        <li>新增文件夹编辑功能（名称、描述、封面）。</li>
                                        <li>优化相册显示逻辑：已归类相册现在依然会显示在主屏幕。</li>
                                    </ul>
                                </div>
                            </section>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AboutModal;