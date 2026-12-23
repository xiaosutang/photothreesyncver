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
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel max-w-md" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">帮助与信息</h2>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <div className="space-y-6 p-4 sm:p-5">
                    <div className="border-b border-[var(--border)] pb-5 text-center">
                        <img src="/icon.png" alt="Logo" className="mx-auto mb-3 h-16 w-16 rounded-2xl shadow-sm" />
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">时光集 · Reverie</h3>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">Version 3.1.0</p>
                    </div>

                    <section>
                        <h4 className="ui-section-title !px-0">快速上手指南</h4>
                        <div className="space-y-2.5 rounded-xl bg-[var(--background-alt)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
                            <p><strong>1. 开屏与欣赏：</strong>设置中可开关开屏并自定义 1–120 秒；「沉浸欣赏」可全屏随机展示相册照片，自定义时长、照片数量与是否显示应用大字。</p>
                            <p><strong>2. 账号隔离：</strong>每个账号拥有独立本地数据空间，可在「我的」页面一键切换、添加账号或切回游客。</p>
                            <p><strong>3. 签到与等级：</strong>每日签到、上传图片都能获得经验值，统计页可查看签到日历与经验记录。</p>
                            <p><strong>4. 独立视图：</strong>每个相册都会记住你为它设置的浏览方式（网格或时间线）和列数。</p>
                            <p><strong>5. 手势操作：</strong>双击或双指捏合可缩放图片，旋转按钮能让竖图铺满屏幕。</p>
                            <p><strong>6. 豪华 UI：</strong>「我的」页面中可以开启，为卡片和导航增加克制的毛玻璃层次。</p>
                        </div>
                    </section>

                    <div>
                        <button
                            type="button"
                            onClick={() => setShowLogs(!showLogs)}
                            className="ui-btn ui-btn-secondary w-full"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-transform duration-200 ${showLogs ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                            <span>{showLogs ? '收起更新日志' : '查看历史更新日志'}</span>
                        </button>
                    </div>

                    {showLogs && (
                        <div className="animate-fade-in space-y-5 pt-1">
                            <section>
                                <h4 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">2026-12-23</h4>
                                <div className="rounded-xl bg-[var(--background-alt)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    <ul className="list-inside list-disc space-y-1">
                                        <li>项目更名为「时光集 · Reverie」，重做欢迎/登录/游客入口。</li>
                                        <li>新增本地账号隔离与账号切换、记住账号列表。</li>
                                        <li>开屏动画升级为 6 行分层视差、噪点、星星与展示字体，时长支持 1–120 秒。</li>
                                        <li>新增「沉浸欣赏」全屏随机照片模式，可自定义时长、照片数量与标题显示。</li>
                                        <li>全局界面重构为 Craft 风格中性色设计系统，保留全部功能。</li>
                                    </ul>
                                </div>
                            </section>

                            <section>
                                <h4 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">2026-12-9</h4>
                                <div className="rounded-xl bg-[var(--background-alt)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    <ul className="list-inside list-disc space-y-1">
                                        <li><strong>【新增】</strong>回收站：删除的相册和媒体保留 30 天，可恢复或永久删除，过期自动清理。</li>
                                        <li><strong>【新增】</strong>数据管理可选择备份包含 WebDAV 地址、用户名、文件名和代理（密码始终不导出）。</li>
                                        <li><strong>【优化】</strong>打开相册、时间线或空间时立即加载当前页图片，并预取下一页。</li>
                                        <li><strong>【修复】</strong>PWA 构建、离线壳缓存和本地图标，样式不再依赖 CDN。</li>
                                        <li><strong>【修复】</strong>备份导入校验与失败回滚，坏数据导致的白屏可通过恢复页导出数据。</li>
                                        <li>版本升级至 v2.3.0。</li>
                                    </ul>
                                </div>
                            </section>

                            <section>
                                <h4 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">2026-1-25</h4>
                                <div className="rounded-xl bg-[var(--background-alt)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    <ul className="list-inside list-disc space-y-1">
                                        <li><strong>【新增】</strong>签到日历：直观查看签到记录和连续天数。</li>
                                        <li><strong>【优化】</strong>经验值记录可折叠，界面更整洁。</li>
                                        <li><strong>【修复】</strong>每日签到现在每天只能成功签到一次。</li>
                                        <li>版本升级至 v2.2.1。</li>
                                    </ul>
                                </div>
                            </section>

                            <section>
                                <h4 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">2026-1-24</h4>
                                <div className="rounded-xl bg-[var(--background-alt)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    <ul className="list-inside list-disc space-y-1">
                                        <li><strong>【新增】</strong>签到等级系统：每日任务获取经验值并升级。</li>
                                        <li><strong>【新增】</strong>每个相册独立保存视图设置（网格/时间线/大小）。</li>
                                        <li><strong>【新增】</strong>时间线视图支持调整网格大小。</li>
                                    </ul>
                                </div>
                            </section>

                            <section>
                                <h4 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">2026-1-23</h4>
                                <div className="rounded-xl bg-[var(--background-alt)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    <ul className="list-inside list-disc space-y-1">
                                        <li>新增文件夹编辑功能（名称、描述、封面）。</li>
                                        <li>优化相册显示逻辑：已归类相册依然会显示在主屏幕。</li>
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
