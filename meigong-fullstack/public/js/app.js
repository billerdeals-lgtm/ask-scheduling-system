// 应用主模块
const App = {
    currentUser: null,
    currentWeekOffset: 0,
    selectedArtistId: null,
    pendingAttachments: [],

    // 初始化应用
    init() {
        this.bindEvents();
        this.checkLogin();
    },

    // 绑定事件
    bindEvents() {
        // 登录相关
        document.getElementById('login-btn').addEventListener('click', () => this.login());
        document.getElementById('login-password').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.login();
        });
        document.getElementById('login-username').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') document.getElementById('login-password').focus();
        });
        document.getElementById('logout-btn').addEventListener('click', () => this.logout());
        document.getElementById('change-password-btn').addEventListener('click', () => this.showPasswordModal());
        document.getElementById('user-admin-btn').addEventListener('click', () => this.showUserAdminModal());

        // 导航相关
        document.getElementById('notification-bell').addEventListener('click', () => this.showNotifications());
        document.getElementById('close-notification-modal').addEventListener('click', () => this.hideNotifications());

        // 管理员任务总览筛选
        document.getElementById('admin-task-view').addEventListener('change', () => this.onAdminFilterChange());
        document.getElementById('admin-task-person').addEventListener('change', () => this.renderAdminTaskOverview());
        document.getElementById('admin-task-status').addEventListener('change', () => this.renderAdminTaskOverview());

        // 日历相关
        document.getElementById('prev-week').addEventListener('click', () => this.changeWeek(-1));
        document.getElementById('next-week').addEventListener('click', () => this.changeWeek(1));

        // 创建任务相关
        document.getElementById('create-task-btn')?.addEventListener('click', () => this.showCreateTaskModal());
        document.getElementById('close-modal').addEventListener('click', () => this.hideCreateTaskModal());
        document.getElementById('cancel-task').addEventListener('click', () => this.hideCreateTaskModal());
        document.getElementById('create-task-form').addEventListener('submit', (e) => this.createTask(e));

        // 文件上传
        document.getElementById('upload-area').addEventListener('click', () => document.getElementById('file-input').click());
        document.getElementById('file-input').addEventListener('change', (e) => this.handleFileUpload(e));

        // 任务详情模态框
        document.getElementById('close-detail-modal').addEventListener('click', () => this.hideTaskDetail());

        // 筛选器
        document.getElementById('artist-task-filter')?.addEventListener('change', (e) => this.filterArtistTasks(e.target.value));
        document.getElementById('business-task-filter')?.addEventListener('change', (e) => this.filterBusinessTasks(e.target.value));
    },

    // 检查登录状态
    async checkLogin() {
        try {
            const user = await DataStore.restore();
            if (user) {
                this.currentUser = user;
                await this.showApp();
            }
        } catch (e) {
            console.error(e);
        }
    },

    // 登录
    async login() {
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        const btn = document.getElementById('login-btn');

        if (!username || !password) {
            alert('请输入用户名和密码');
            return;
        }

        btn.disabled = true;
        btn.textContent = '登录中…';
        try {
            const user = await DataStore.login(username, password);
            this.currentUser = user;
            document.getElementById('login-password').value = '';
            await this.showApp();
        } catch (e) {
            alert('登录失败：' + e.message);
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-sign-in-alt mr-2"></i>登录';
        }
    },

    // 登出
    async logout() {
        await DataStore.logout();
        this.currentUser = null;
        this.stopAutoRefresh();
        document.getElementById('login-page').classList.remove('hidden');
        document.getElementById('app').classList.add('hidden');
    },

    // 显示应用
    async showApp() {
        // 确保数据已加载
        if (DataStore.cache.users.length === 0) {
            try { await DataStore.loadAll(); } catch (e) { console.error(e); }
        }
        // 管理员/业务需要各美工负载（聚合数据）
        if (this.currentUser.role === 'admin' || this.currentUser.role === 'business') {
            try { await DataStore.loadWorkloads(); } catch (e) { console.error(e); }
        }

        document.getElementById('login-page').classList.add('hidden');
        document.getElementById('app').classList.remove('hidden');

        // 更新用户信息显示
        document.getElementById('current-user-name').textContent = this.currentUser.name;
        const roleNames = { admin: '管理员', artist: '美工', business: '业务' };
        document.getElementById('current-user-role').textContent = roleNames[this.currentUser.role];

        // 仅管理员可见「用户管理」
        document.getElementById('user-admin-btn').classList.toggle('hidden', this.currentUser.role !== 'admin');

        // 根据角色显示对应视图
        document.getElementById('admin-view').classList.add('hidden');
        document.getElementById('artist-view').classList.add('hidden');
        document.getElementById('business-view').classList.add('hidden');
        document.getElementById(`${this.currentUser.role}-view`).classList.remove('hidden');

        // 初始化对应视图
        this.initView();

        // 更新通知
        this.updateNotificationBadge();

        // 定时刷新（多人协作时同步最新数据）
        this.startAutoRefresh();
    },

    // 拉取最新数据并重绘当前视图
    async refreshData() {
        if (!this.currentUser) return;
        try {
            const jobs = [DataStore.refreshTasks(), DataStore.refreshNotifications()];
            if (this.currentUser.role === 'admin' || this.currentUser.role === 'business') {
                jobs.push(DataStore.loadWorkloads());
            }
            await Promise.all(jobs);
        } catch (e) {
            return;
        }
        if (document.querySelector('.fixed.inset-0:not(.hidden)')) return; // 有弹窗时暂不重绘
        this.initView();
        this.updateNotificationBadge();
    },

    startAutoRefresh() {
        this.stopAutoRefresh();
        this.refreshTimer = setInterval(() => this.refreshData(), 30000);
    },

    stopAutoRefresh() {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
    },

    // 初始化视图
    initView() {
        switch (this.currentUser.role) {
            case 'admin':
                this.initAdminView();
                break;
            case 'artist':
                this.initArtistView();
                break;
            case 'business':
                this.initBusinessView();
                break;
        }
    },

    // 初始化管理员视图
    initAdminView() {
        this.renderArtistList();
        this.renderCalendar();
        this.updateStats();
        this.populateAdminPersonOptions();
        this.renderAdminTaskOverview();
    },

    // 填充「按角色筛选」的人员下拉
    populateAdminPersonOptions() {
        const view = document.getElementById('admin-task-view').value;
        const personSelect = document.getElementById('admin-task-person');
        const current = personSelect.value;

        if (view === 'all') {
            personSelect.innerHTML = '<option value="">请选择</option>';
            personSelect.disabled = true;
            return;
        }

        const users = DataStore.getUsers(view); // view 为 'artist' 或 'business'
        personSelect.innerHTML = '<option value="">全部' + (view === 'artist' ? '美工' : '业务') + '</option>';
        users.forEach(u => {
            const option = document.createElement('option');
            option.value = u.id;
            option.textContent = u.name + (u.company ? `（${u.company}）` : '');
            if (u.id === current) option.selected = true;
            personSelect.appendChild(option);
        });
        personSelect.disabled = false;
    },

    // 视角切换
    onAdminFilterChange() {
        this.populateAdminPersonOptions();
        this.renderAdminTaskOverview();
    },

    // 渲染任务总览（管理员，按角色/人/状态筛选）
    renderAdminTaskOverview() {
        const container = document.getElementById('admin-task-list');
        if (!container) return;

        const view = document.getElementById('admin-task-view').value;
        const personId = document.getElementById('admin-task-person').value;
        const status = document.getElementById('admin-task-status').value;

        const filters = { status };
        if (view === 'artist' && personId) filters.artist_id = personId;
        if (view === 'business' && personId) filters.business_id = personId;

        let tasks = DataStore.getTasks(filters);
        // 「按美工」且未选具体人时，仅看已派单任务
        if (view === 'artist' && !personId) tasks = tasks.filter(t => t.artist_id);
        if (view === 'business' && !personId) tasks = tasks.filter(t => t.business_id);

        if (tasks.length === 0) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-inbox"></i><p>暂无任务</p></div>';
            return;
        }
        container.innerHTML = tasks.map(task => this.renderTaskCard(task)).join('');
    },

    // 渲染美工列表
    renderArtistList() {
        const artists = DataStore.getUsers('artist');
        const container = document.getElementById('admin-artist-list');
        
        container.innerHTML = artists.map(artist => {
            const workload = DataStore.getArtistWorkload(artist.id);
            const loadClass = workload.loadPercentage > 75 ? 'high' : 
                            workload.loadPercentage > 50 ? 'medium' : 'low';
            
            return `
                <div class="artist-card ${this.selectedArtistId === artist.id ? 'selected' : ''}" 
                     onclick="App.selectArtist('${artist.id}')">
                    <div class="flex items-center justify-between mb-2">
                        <div class="font-medium text-gray-800">${artist.name}</div>
                        <div class="text-xs ${workload.loadPercentage > 75 ? 'text-red-500' : 'text-green-500'}">
                            ${workload.loadPercentage > 75 ? '忙碌' : '可接单'}
                        </div>
                    </div>
                    <div class="text-sm text-gray-500 mb-2">
                        当前任务: ${workload.activeTaskCount} | 本周: ${workload.weekHours}h
                    </div>
                    <div class="workload-bar">
                        <div class="workload-fill workload-${loadClass}" style="width: ${workload.loadPercentage}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    },

    // 选择美工
    selectArtist(artistId) {
        this.selectedArtistId = artistId;
        this.renderArtistList();
        this.renderCalendar();
        
        const artist = DataStore.getUser(artistId);
        document.getElementById('calendar-title').textContent = `${artist.name} - 排期日历`;
    },

    // 渲染日历
    renderCalendar() {
        const today = new Date();
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay() + 1 + (this.currentWeekOffset * 7));
        
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 4);

        // 更新周范围显示
        const formatDate = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
        document.getElementById('week-range').textContent = `${formatDate(weekStart)} - ${formatDate(weekEnd)}`;

        const container = document.getElementById('calendar-grid');
        container.innerHTML = '';

        const days = ['周一', '周二', '周三', '周四', '周五'];
        
        for (let i = 0; i < 5; i++) {
            const currentDate = new Date(weekStart);
            currentDate.setDate(weekStart.getDate() + i);
            const dateStr = currentDate.toISOString().split('T')[0];
            const isToday = dateStr === today.toISOString().split('T')[0];
            
            let tasksHtml = '';
            if (this.selectedArtistId) {
                const tasks = DataStore.getArtistTasksForDate(this.selectedArtistId, dateStr);
                tasksHtml = tasks.map(task => `
                    <div class="calendar-task ${task.priority.toLowerCase()}" 
                         onclick="App.showTaskDetail('${task.id}')"
                         title="${task.title}">
                        ${task.title}
                    </div>
                `).join('');
            }
            
            container.innerHTML += `
                <div class="calendar-day ${isToday ? 'today' : ''}">
                    <div class="calendar-day-header">
                        <div class="text-xs text-gray-400">${days[i]}</div>
                        <div class="font-medium">${currentDate.getDate()}</div>
                    </div>
                    <div class="space-y-1">
                        ${tasksHtml}
                    </div>
                </div>
            `;
        }
    },

    // 切换周
    changeWeek(direction) {
        this.currentWeekOffset += direction;
        this.renderCalendar();
    },

    // 更新统计
    updateStats() {
        const stats = DataStore.getTaskStats();
        document.getElementById('stat-total').textContent = stats.total;
        document.getElementById('stat-progress').textContent = stats.in_progress;
        document.getElementById('stat-completed').textContent = stats.completed;
        document.getElementById('stat-pending').textContent = stats.pending;
        document.getElementById('stat-paused').textContent = stats.paused;
    },

    // 初始化美工视图
    initArtistView() {
        this.renderArtistTaskList();
        this.renderArtistSchedule();
        this.updateArtistStats();
    },

    // 更新美工任务统计
    updateArtistStats() {
        const tasks = DataStore.getTasks({ status: 'all' });
        const stats = {
            pending: tasks.filter(t => t.status === 'pending').length,
            scheduled: tasks.filter(t => t.status === 'scheduled').length,
            in_progress: tasks.filter(t => ['in_progress', 'revision'].includes(t.status)).length,
            paused: tasks.filter(t => t.status === 'paused').length,
            review: tasks.filter(t => t.status === 'review').length,
            completed: tasks.filter(t => t.status === 'completed').length
        };
        
        document.getElementById('artist-stat-pending').textContent = stats.pending;
        document.getElementById('artist-stat-scheduled').textContent = stats.scheduled;
        document.getElementById('artist-stat-progress').textContent = stats.in_progress;
        document.getElementById('artist-stat-paused').textContent = stats.paused;
        document.getElementById('artist-stat-review').textContent = stats.review;
        document.getElementById('artist-stat-completed').textContent = stats.completed;
    },

    // 渲染美工任务列表
    renderArtistTaskList(filter = 'all') {
        const tasks = DataStore.getTasks({ status: filter });
        const container = document.getElementById('artist-task-list');
        
        if (tasks.length === 0) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-inbox"></i><p>暂无任务</p></div>';
            return;
        }

        container.innerHTML = tasks.map(task => this.renderTaskCard(task)).join('');
    },

    // 渲染任务卡片
    renderTaskCard(task) {
        const statusNames = {
            pending: '待接单',
            scheduled: '已排期',
            in_progress: '进行中',
            paused: '已暂停',
            revision: '修改中',
            review: '验收中',
            completed: '已完成'
        };

        const priorityNames = {
            P0: '紧急',
            P1: '高',
            P2: '中',
            P3: '低'
        };

        const artist = task.artist_id ? DataStore.getUser(task.artist_id) : null;
        const business = DataStore.getUser(task.business_id);

        return `
            <div class="task-card" onclick="App.showTaskDetail('${task.id}')">
                <div class="flex items-start justify-between mb-2">
                    <div class="flex items-center space-x-2">
                        <span class="priority-${task.priority.toLowerCase()} px-2 py-0.5 rounded text-xs font-medium">
                            ${task.priority}
                        </span>
                        <span class="font-medium text-gray-800">${task.title}</span>
                    </div>
                    <span class="status-${task.status} px-2 py-0.5 rounded text-xs">
                        ${statusNames[task.status]}
                    </span>
                </div>
                <p class="text-sm text-gray-500 mb-2 line-clamp-2">${task.description}</p>
                <div class="flex items-center justify-between text-xs text-gray-400">
                    <div class="flex items-center space-x-3">
                        ${task.type ? `<span><i class="fas fa-tag mr-1"></i>${task.type}</span>` : ''}
                        ${artist ? `<span><i class="fas fa-user mr-1"></i>${artist.name}</span>` : ''}
                        ${business ? `<span><i class="fas fa-building mr-1"></i>${business.company || business.name}</span>` : ''}
                    </div>
                    <span><i class="fas fa-clock mr-1"></i>截止: ${task.deadline}</span>
                </div>
            </div>
        `;
    },

    // 筛选美工任务
    filterArtistTasks(filter) {
        this.renderArtistTaskList(filter);
        this.updateArtistStats();
    },

    // 渲染美工排期
    renderArtistSchedule() {
        const today = new Date();
        const tasks = DataStore.getTasks({ status: 'all' });
        const container = document.getElementById('artist-schedule');
        
        // 获取未来7天的排期
        const scheduleItems = [];
        for (let i = 0; i < 7; i++) {
            const date = new Date(today);
            date.setDate(today.getDate() + i);
            const dateStr = date.toISOString().split('T')[0];
            
            const dayTasks = tasks.filter(t => 
                t.schedule && t.schedule.some(s => s.date === dateStr)
            );
            
            if (dayTasks.length > 0) {
                const totalHours = dayTasks.reduce((sum, t) => {
                    const schedule = t.schedule.find(s => s.date === dateStr);
                    return sum + (schedule ? schedule.hours : 0);
                }, 0);
                
                scheduleItems.push({
                    date: dateStr,
                    tasks: dayTasks,
                    totalHours
                });
            }
        }

        if (scheduleItems.length === 0) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-calendar"></i><p>暂无排期</p></div>';
            return;
        }

        container.innerHTML = scheduleItems.map(item => {
            const date = new Date(item.date);
            const isToday = item.date === today.toISOString().split('T')[0];
            const isPast = new Date(item.date) < new Date(today.toISOString().split('T')[0]);
            const expandId = `schedule-expand-${item.date}`;
            
            return `
                <div class="schedule-day ${isToday ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50 border border-gray-200'} rounded-lg">
                    <div class="flex items-center justify-between p-3 cursor-pointer hover:bg-gray-100 rounded-lg transition" onclick="App.toggleScheduleExpand('${expandId}')">
                        <div class="flex items-center">
                            <i class="fas fa-chevron-right text-gray-400 mr-2 transition-transform" id="icon-${expandId}"></i>
                            <div class="font-medium ${isToday ? 'text-blue-700' : 'text-gray-700'}">
                                ${date.getMonth() + 1}/${date.getDate()} ${['日', '一', '二', '三', '四', '五', '六'][date.getDay()]}
                                ${isToday ? '<span class="text-xs bg-blue-500 text-white px-1.5 py-0.5 rounded ml-2">今天</span>' : ''}
                            </div>
                        </div>
                        <div class="text-xs ${item.totalHours > 8 ? 'text-red-500' : 'text-gray-500'}">
                            ${item.totalHours}h | ${item.tasks.length}个任务
                        </div>
                    </div>
                    <div id="${expandId}" class="hidden px-3 pb-3">
                        <div class="space-y-2">
                            ${item.tasks.map(task => {
                                const schedule = task.schedule.find(s => s.date === item.date);
                                const canStart = task.status === 'scheduled' && !isPast;
                                const inProgress = ['in_progress', 'revision'].includes(task.status);
                                
                                return `
                                    <div class="bg-white p-3 rounded border border-gray-100">
                                        <div class="flex items-center justify-between mb-2">
                                            <div class="flex items-center space-x-2">
                                                <span class="priority-${task.priority.toLowerCase()} px-1.5 py-0.5 rounded text-xs font-medium">${task.priority}</span>
                                                <span class="text-sm font-medium text-gray-800">${task.title}</span>
                                            </div>
                                            <span class="status-${task.status} px-2 py-0.5 rounded text-xs">${this.getStatusName(task.status)}</span>
                                        </div>
                                        <div class="flex items-center justify-between text-xs text-gray-500 mb-2">
                                            <span><i class="fas fa-clock mr-1"></i>排期: ${schedule ? schedule.hours : 0}小时</span>
                                            <span><i class="fas fa-calendar mr-1"></i>截止: ${task.deadline}</span>
                                        </div>
                                        ${task.description ? `<p class="text-xs text-gray-500 mb-2 line-clamp-2">${task.description}</p>` : ''}
                                        <div class="flex items-center justify-end space-x-2">
                                            <button onclick="App.showTaskDetail('${task.id}')" class="text-xs px-2 py-1 text-blue-500 hover:bg-blue-50 rounded transition">
                                                <i class="fas fa-eye mr-1"></i>查看
                                            </button>
                                            ${canStart ? `
                                                <button onclick="event.stopPropagation(); App.updateStatus('${task.id}', 'in_progress')" class="text-xs px-2 py-1 bg-green-500 text-white hover:bg-green-600 rounded transition">
                                                    <i class="fas fa-play mr-1"></i>提前开始
                                                </button>
                                            ` : ''}
                                            ${inProgress ? `
                                                <button onclick="event.stopPropagation(); App.showTaskDetail('${task.id}')" class="text-xs px-2 py-1 bg-yellow-500 text-white hover:bg-yellow-600 rounded transition">
                                                    <i class="fas fa-edit mr-1"></i>继续制作
                                                </button>
                                            ` : ''}
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    // 切换排期展开/收起
    toggleScheduleExpand(expandId) {
        const expandEl = document.getElementById(expandId);
        const icon = document.getElementById(`icon-${expandId}`);
        
        if (expandEl.classList.contains('hidden')) {
            expandEl.classList.remove('hidden');
            icon.style.transform = 'rotate(90deg)';
        } else {
            expandEl.classList.add('hidden');
            icon.style.transform = 'rotate(0deg)';
        }
    },

    // 获取状态名称
    getStatusName(status) {
        const statusNames = {
            pending: '待接单',
            scheduled: '已排期',
            in_progress: '进行中',
            paused: '已暂停',
            revision: '修改中',
            review: '验收中',
            completed: '已完成'
        };
        return statusNames[status] || status;
    },

    // 初始化业务视图
    initBusinessView() {
        this.renderBusinessArtistList();
        this.renderBusinessTaskList();
    },

    // 渲染业务美工列表
    renderBusinessArtistList() {
        const artists = DataStore.getUsers('artist');
        const container = document.getElementById('business-artist-list');
        
        // 按负载排序
        const sortedArtists = artists.map(artist => ({
            ...artist,
            workload: DataStore.getArtistWorkload(artist.id)
        })).sort((a, b) => a.workload.loadPercentage - b.workload.loadPercentage);

        container.innerHTML = sortedArtists.map(artist => {
            const loadClass = artist.workload.loadPercentage > 75 ? 'high' : 
                            artist.workload.loadPercentage > 50 ? 'medium' : 'low';
            
            return `
                <div class="artist-card" onclick="App.selectBusinessArtist('${artist.id}')">
                    <div class="flex items-center justify-between mb-2">
                        <div class="font-medium text-gray-800">${artist.name}</div>
                        <div class="text-xs ${artist.workload.loadPercentage > 75 ? 'text-red-500' : 'text-green-500'}">
                            ${artist.workload.loadPercentage > 75 ? '忙碌' : '可接单'}
                        </div>
                    </div>
                    <div class="text-sm text-gray-500 mb-2">
                        预估空闲: ${Math.max(0, 40 - artist.workload.weekHours)}h
                    </div>
                    <div class="workload-bar">
                        <div class="workload-fill workload-${loadClass}" style="width: ${artist.workload.loadPercentage}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    },

    // 选择美工（业务视图）
    selectBusinessArtist(artistId) {
        this.selectedArtistId = artistId;
        this.showCreateTaskModal();
    },

    // 渲染业务任务列表
    renderBusinessTaskList(filter = 'all') {
        const tasks = DataStore.getTasks({ business_id: this.currentUser.id, status: filter });
        const container = document.getElementById('business-task-list');
        
        if (tasks.length === 0) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-inbox"></i><p>暂无任务</p></div>';
            return;
        }

        container.innerHTML = tasks.map(task => this.renderTaskCard(task)).join('');
    },

    // 筛选业务任务
    filterBusinessTasks(filter) {
        this.renderBusinessTaskList(filter);
    },

    // 显示创建任务模态框
    showCreateTaskModal() {
        const modal = document.getElementById('create-task-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        modal.querySelector('.bg-white').classList.add('modal-enter');
        
        // 填充美工下拉框
        const artistSelect = document.querySelector('select[name="artist_id"]');
        const artists = DataStore.getUsers('artist');
        artistSelect.innerHTML = '<option value="">不指定（待接单）</option>';
        artists.forEach(artist => {
            const option = document.createElement('option');
            option.value = artist.id;
            option.textContent = artist.name;
            if (artist.id === this.selectedArtistId) {
                option.selected = true;
            }
            artistSelect.appendChild(option);
        });
        
        // 设置默认截止日期
        const deadlineInput = document.querySelector('input[name="deadline"]');
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);
        deadlineInput.value = nextWeek.toISOString().split('T')[0];
    },

    // 隐藏创建任务模态框
    hideCreateTaskModal() {
        const modal = document.getElementById('create-task-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        document.getElementById('create-task-form').reset();
        document.getElementById('file-list').innerHTML = '';
        this.pendingAttachments = [];
        this.selectedArtistId = null;
    },

    // 处理文件上传（单文件 < 1MB，上传到服务器）
    async handleFileUpload(e) {
        const files = Array.from(e.target.files);
        e.target.value = ''; // 允许重复选择同一文件

        for (const file of files) {
            if (file.size > DataStore.MAX_FILE_SIZE) {
                alert(`「${file.name}」超过 1MB，已跳过。`);
                continue;
            }
            if (this.pendingAttachments.length >= 20) {
                alert('每个任务最多 20 个附件。');
                break;
            }
            this.renderPendingFile(file.name, null, true); // 上传中占位
            try {
                const ref = await DataStore.uploadFile(file);
                this.pendingAttachments.push(ref);
                this.renderPendingAttachments();
            } catch (err) {
                alert(`「${file.name}」上传失败：${err.message}`);
                this.renderPendingAttachments();
            }
        }
    },

    renderPendingFile(name, _unused, uploading) {
        const container = document.getElementById('file-list');
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between bg-gray-50 p-2 rounded';
        div.innerHTML = `<span class="text-sm text-gray-600"><i class="fas fa-file mr-2"></i>${name}</span>
            <span class="text-xs text-gray-400">${uploading ? '上传中…' : ''}</span>`;
        container.appendChild(div);
    },

    renderPendingAttachments() {
        const container = document.getElementById('file-list');
        container.innerHTML = this.pendingAttachments.map((a, i) => `
            <div class="flex items-center justify-between bg-gray-50 p-2 rounded">
                <span class="text-sm text-gray-600"><i class="fas fa-file mr-2"></i>${a.name}
                    <span class="text-xs text-gray-400">(${this.formatSize(a.size)})</span></span>
                <button type="button" class="text-red-500 hover:text-red-700" onclick="App.removePendingAttachment(${i})">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
    },

    removePendingAttachment(index) {
        this.pendingAttachments.splice(index, 1);
        this.renderPendingAttachments();
    },

    formatSize(bytes) {
        if (!bytes) return '0 B';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / 1024 / 1024).toFixed(2) + ' MB';
    },

    escapeAttr(s) {
        return String(s == null ? '' : s)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    // 下载附件（带登录凭证）
    async downloadAttachment(key, name) {
        try {
            const blob = await DataStore.downloadBlob(key);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = name || 'file';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
        } catch (e) {
            alert(e.message);
        }
    },

    // 创建任务
    async createTask(e) {
        e.preventDefault();
        
        const form = e.target;
        const formData = new FormData(form);
        
        const taskData = {
            title: formData.get('title'),
            description: formData.get('description'),
            type: formData.get('type'),
            priority: formData.get('priority'),
            artist_id: formData.get('artist_id') || null,
            business_id: this.currentUser.id,
            deadline: formData.get('deadline'),
            estimated_hours: parseFloat(formData.get('estimated_hours')) || 0,
            attachments: this.pendingAttachments.slice()
        };
        
        try {
            await DataStore.createTask(taskData);
        } catch (err) {
            alert('创建失败：' + err.message);
            return;
        }
        
        this.hideCreateTaskModal();
        this.initView();
        
        // 显示成功提示
        alert('任务创建成功！');
    },

    // 显示任务详情
    showTaskDetail(taskId) {
        const task = DataStore.getTask(taskId);
        if (!task) return;
        
        const modal = document.getElementById('task-detail-modal');
        const container = document.getElementById('task-detail-content');
        
        const statusNames = {
            pending: '待接单',
            scheduled: '已排期',
            in_progress: '进行中',
            paused: '已暂停',
            revision: '修改中',
            review: '验收中',
            completed: '已完成'
        };

        const artist = task.artist_id ? DataStore.getUser(task.artist_id) : null;
        const business = DataStore.getUser(task.business_id);
        
        // 判断当前用户可以执行的操作
        let actionsHtml = '';
        if (this.currentUser.role === 'artist' && this.currentUser.id === task.artist_id) {
            switch (task.status) {
                case 'pending':
                    // 可以接受多个待接单任务
                    actionsHtml = `<button onclick="App.updateStatus('${task.id}', 'scheduled')" class="btn-success">接受任务</button>`;
                    break;
                case 'scheduled':
                    // 可以提前开始制作，也可以调整排期
                    actionsHtml = `
                        <button onclick="App.updateStatus('${task.id}', 'in_progress')" class="btn-primary">开始制作</button>
                        <button onclick="App.showRescheduleModal('${task.id}')" class="btn-secondary">调整排期</button>
                        <button onclick="App.showTransferTaskModal('${task.id}')" class="btn-secondary">转移</button>
                    `;
                    break;
                case 'in_progress':
                    // 进行中可以暂停、转移、申请修改、提交验收，也可以开始其他任务
                    actionsHtml = `
                        <button onclick="App.showPauseTaskModal('${task.id}')" class="btn-warning">暂停</button>
                        <button onclick="App.showTransferTaskModal('${task.id}')" class="btn-secondary">转移</button>
                        <button onclick="App.updateStatus('${task.id}', 'revision')" class="btn-secondary">申请修改</button>
                        <button onclick="App.updateStatus('${task.id}', 'review')" class="btn-success">提交验收</button>
                    `;
                    break;
                case 'paused':
                    actionsHtml = `
                        <button onclick="App.resumeTask('${task.id}')" class="btn-primary">恢复</button>
                        <button onclick="App.showTransferTaskModal('${task.id}')" class="btn-secondary">转移</button>
                    `;
                    break;
                case 'revision':
                    actionsHtml = `
                        <button onclick="App.showPauseTaskModal('${task.id}')" class="btn-warning">暂停</button>
                        <button onclick="App.showTransferTaskModal('${task.id}')" class="btn-secondary">转移</button>
                        <button onclick="App.updateStatus('${task.id}', 'in_progress')" class="btn-primary">继续修改</button>
                    `;
                    break;
            }
        } else if (this.currentUser.role === 'admin') {
            // 管理员可以对所有任务进行操作
            if (task.status === 'review') {
                actionsHtml = `
                    <button onclick="App.updateStatus('${task.id}', 'in_progress')" class="btn-secondary">退回修改</button>
                    <button onclick="App.updateStatus('${task.id}', 'completed')" class="btn-success">验收通过</button>
                `;
            } else if (task.status !== 'completed' && task.status !== 'pending') {
                actionsHtml = `
                    <button onclick="App.showTransferTaskModal('${task.id}')" class="btn-secondary">转移</button>
                    ${task.status === 'paused' ? `<button onclick="App.resumeTask('${task.id}')" class="btn-primary">恢复</button>` : ''}
                `;
            }
        } else if (this.currentUser.role === 'business' && this.currentUser.id === task.business_id) {
            if (task.status === 'review') {
                actionsHtml = `
                    <button onclick="App.updateStatus('${task.id}', 'in_progress')" class="btn-secondary">退回修改</button>
                    <button onclick="App.updateStatus('${task.id}', 'completed')" class="btn-success">验收通过</button>
                `;
            }
        }
        
        container.innerHTML = `
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="text-sm text-gray-500">优先级</label>
                    <div class="mt-1">
                        <span class="priority-${task.priority.toLowerCase()} px-2 py-1 rounded text-sm font-medium">
                            ${task.priority} - ${task.priority === 'P0' ? '紧急' : task.priority === 'P1' ? '高' : task.priority === 'P2' ? '中' : '低'}
                        </span>
                    </div>
                </div>
                <div>
                    <label class="text-sm text-gray-500">状态</label>
                    <div class="mt-1">
                        <span class="status-${task.status} px-2 py-1 rounded text-sm">
                            ${statusNames[task.status]}
                        </span>
                    </div>
                </div>
            </div>
            
            <div>
                <label class="text-sm text-gray-500">任务描述</label>
                <p class="mt-1 text-gray-700">${task.description}</p>
            </div>
            
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="text-sm text-gray-500">设计类型</label>
                    <p class="mt-1 text-gray-700">${task.type || '未指定'}</p>
                </div>
                <div>
                    <label class="text-sm text-gray-500">截止日期</label>
                    <p class="mt-1 text-gray-700">${task.deadline}</p>
                </div>
            </div>
            
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="text-sm text-gray-500">预估工时</label>
                    <p class="mt-1 text-gray-700">${task.estimated_hours || 0} 小时</p>
                </div>
                <div>
                    <label class="text-sm text-gray-500">实际工时</label>
                    <p class="mt-1 text-gray-700">${task.actual_hours || 0} 小时</p>
                </div>
            </div>
            
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="text-sm text-gray-500">指派美工</label>
                    <p class="mt-1 text-gray-700">${artist ? artist.name : '待接单'}</p>
                </div>
                <div>
                    <label class="text-sm text-gray-500">需求方</label>
                    <p class="mt-1 text-gray-700">${business ? business.company || business.name : '未知'}</p>
                </div>
            </div>
            
            ${task.status === 'paused' && task.pause_reason ? `
                <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <div class="flex items-center mb-1">
                        <i class="fas fa-pause-circle text-yellow-500 mr-2"></i>
                        <span class="font-medium text-yellow-700">暂停原因</span>
                    </div>
                    <p class="text-sm text-yellow-600">${task.pause_reason}</p>
                    ${task.paused_at ? `<p class="text-xs text-yellow-500 mt-1">暂停时间: ${task.paused_at}</p>` : ''}
                </div>
            ` : ''}
            
            ${task.schedule && task.schedule.length > 0 ? `
                <div>
                    <label class="text-sm text-gray-500">排期计划</label>
                    <div class="mt-1 space-y-1">
                        ${task.schedule.map(s => `
                            <div class="text-sm bg-gray-50 p-2 rounded">
                                <i class="fas fa-calendar-day mr-2 text-gray-400"></i>${s.date}: ${s.hours}小时
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
            
            ${task.attachments && task.attachments.length > 0 ? `
                <div>
                    <label class="text-sm text-gray-500">附件</label>
                    <div class="mt-1 space-y-1">
                        ${task.attachments.map(a => {
                            if (a && typeof a === 'object' && a.key) {
                                return `<button type="button" onclick="App.downloadAttachment('${a.key}','${this.escapeAttr(a.name)}')"
                                    class="w-full text-left text-sm bg-gray-50 p-2 rounded hover:bg-gray-100 transition">
                                    <i class="fas fa-download mr-2 text-blue-500"></i>${a.name}
                                    <span class="text-xs text-gray-400">(${this.formatSize(a.size)})</span>
                                </button>`;
                            }
                            return `<div class="text-sm bg-gray-50 p-2 rounded">
                                <i class="fas fa-file mr-2 text-gray-400"></i>${a}
                            </div>`;
                        }).join('')}
                    </div>
                </div>
            ` : ''}
            
            ${task.comments && task.comments.length > 0 ? `
                <div>
                    <label class="text-sm text-gray-500">沟通记录</label>
                    <div class="mt-1 space-y-2 max-h-40 overflow-y-auto">
                        ${task.comments.map(c => {
                            const user = DataStore.getUser(c.user);
                            return `
                                <div class="text-sm bg-gray-50 p-2 rounded">
                                    <div class="flex items-center justify-between mb-1">
                                        <span class="font-medium text-gray-700">${user ? user.name : '未知用户'}</span>
                                        <span class="text-xs text-gray-400">${c.time}</span>
                                    </div>
                                    <p class="text-gray-600">${c.content}</p>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : ''}
            
            ${actionsHtml ? `
                <div class="flex justify-end space-x-2 pt-4 border-t">
                    ${actionsHtml}
                </div>
            ` : ''}
        `;
        
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    },

    // 隐藏任务详情
    hideTaskDetail() {
        const modal = document.getElementById('task-detail-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    },

    // 更新任务状态
    async updateStatus(taskId, newStatus) {
        const comment = prompt('请输入备注（可选）：');
        if (comment === null) return;
        try {
            await DataStore.updateTaskStatus(taskId, newStatus, comment || '', this.currentUser.id);
        } catch (e) {
            alert('操作失败：' + e.message);
            return;
        }
        this.hideTaskDetail();
        this.initView();
        this.updateNotificationBadge();
    },

    // 恢复任务
    async resumeTask(taskId) {
        try {
            await DataStore.resumeTask(taskId, this.currentUser.id);
        } catch (e) {
            alert('操作失败：' + e.message);
            return;
        }
        this.hideTaskDetail();
        this.initView();
        this.updateNotificationBadge();
        alert('任务已恢复！');
    },

    // 显示暂停任务模态框
    showPauseTaskModal(taskId) {
        this.currentTaskId = taskId;
        const modal = document.getElementById('pause-task-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.getElementById('pause-reason').value = '';
    },

    // 隐藏暂停任务模态框
    hidePauseTaskModal() {
        const modal = document.getElementById('pause-task-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        this.currentTaskId = null;
    },

    // 确认暂停任务
    async confirmPauseTask() {
        const reason = document.getElementById('pause-reason').value;
        if (!reason.trim()) {
            alert('请输入暂停原因');
            return;
        }
        
        try {
            await DataStore.pauseTask(this.currentTaskId, reason, this.currentUser.id);
        } catch (e) {
            alert('操作失败：' + e.message);
            return;
        }
        this.hidePauseTaskModal();
        this.hideTaskDetail();
        this.initView();
        this.updateNotificationBadge();
        alert('任务已暂停！');
    },

    // 显示转移任务模态框
    showTransferTaskModal(taskId) {
        this.currentTaskId = taskId;
        const modal = document.getElementById('transfer-task-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        
        // 填充美工下拉框
        const artistSelect = document.getElementById('transfer-artist');
        const artists = DataStore.getUsers('artist');
        artistSelect.innerHTML = '<option value="">请选择美工</option>';
        artists.forEach(artist => {
            if (artist.id !== this.currentUser.id) { // 不能转移给自己
                const option = document.createElement('option');
                option.value = artist.id;
                option.textContent = artist.name;
                artistSelect.appendChild(option);
            }
        });
        
        document.getElementById('transfer-reason').value = '';
    },

    // 隐藏转移任务模态框
    hideTransferTaskModal() {
        const modal = document.getElementById('transfer-task-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        this.currentTaskId = null;
    },

    // 确认转移任务
    async confirmTransferTask() {
        const newArtistId = document.getElementById('transfer-artist').value;
        const reason = document.getElementById('transfer-reason').value;
        
        if (!newArtistId) {
            alert('请选择目标美工');
            return;
        }
        
        try {
            await DataStore.transferTask(this.currentTaskId, newArtistId, reason, this.currentUser.id);
        } catch (e) {
            alert('操作失败：' + e.message);
            return;
        }
        this.hideTransferTaskModal();
        this.hideTaskDetail();
        this.initView();
        this.updateNotificationBadge();
        alert('任务已转移！');
    },

    // 显示通知
    showNotifications() {
        const notifications = DataStore.getNotifications(this.currentUser.id);
        const container = document.getElementById('notification-list');
        
        if (notifications.length === 0) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-bell-slash"></i><p>暂无通知</p></div>';
        } else {
            container.innerHTML = notifications.map(n => `
                <div class="p-3 ${n.read ? 'bg-gray-50' : 'bg-blue-50 border border-blue-200'} rounded-lg cursor-pointer"
                     onclick="App.markNotificationRead('${n.id}')">
                    <div class="flex items-center justify-between mb-1">
                        <span class="font-medium text-gray-800">${n.title}</span>
                        <span class="text-xs text-gray-400">${n.time}</span>
                    </div>
                    <p class="text-sm text-gray-600">${n.content}</p>
                </div>
            `).join('');
        }
        
        const modal = document.getElementById('notification-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        
        // 标记所有为已读
        DataStore.markAllNotificationsRead(this.currentUser.id);
        this.updateNotificationBadge();
    },

    // 隐藏通知
    hideNotifications() {
        const modal = document.getElementById('notification-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    },

    // 标记通知已读
    markNotificationRead(notificationId) {
        DataStore.markNotificationRead(notificationId);
        this.updateNotificationBadge();
    },

    // 更新通知徽章
    updateNotificationBadge() {
        const count = DataStore.getUnreadNotificationCount(this.currentUser.id);
        const badge = document.getElementById('notification-count');
        
        if (count > 0) {
            badge.textContent = count;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    },

    // 显示修改密码模态框
    showPasswordModal() {
        const modal = document.getElementById('password-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.getElementById('old-password').value = '';
        document.getElementById('new-password').value = '';
        document.getElementById('confirm-password').value = '';

        const resetSection = document.getElementById('admin-reset-section');
        if (this.currentUser.role === 'admin') {
            resetSection.classList.remove('hidden');
            const select = document.getElementById('reset-user-select');
            const roleName = { admin: '管理员', artist: '美工', business: '业务' };
            select.innerHTML = '<option value="">请选择用户</option>';
            DataStore.getUsers().forEach(u => {
                const option = document.createElement('option');
                option.value = u.id;
                option.textContent = `${u.name}（${roleName[u.role] || u.role}）` + (u.id === this.currentUser.id ? ' - 我' : '');
                select.appendChild(option);
            });
            document.getElementById('reset-password').value = '';
        } else {
            resetSection.classList.add('hidden');
        }
    },

    hidePasswordModal() {
        const modal = document.getElementById('password-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    },

    // 提交自助修改密码
    async submitPasswordChange() {
        const oldPwd = document.getElementById('old-password').value;
        const newPwd = document.getElementById('new-password').value;
        const confirmPwd = document.getElementById('confirm-password').value;

        if (!oldPwd || !newPwd) { alert('请填写原密码和新密码'); return; }
        if (newPwd.length < 6) { alert('新密码至少 6 位'); return; }
        if (newPwd !== confirmPwd) { alert('两次输入的新密码不一致'); return; }

        try {
            await DataStore.changePassword(oldPwd, newPwd);
        } catch (e) {
            alert('修改失败：' + e.message);
            return;
        }
        this.hidePasswordModal();
        alert('密码修改成功！');
    },

    // 管理员重置他人密码
    async adminResetPassword() {
        const userId = document.getElementById('reset-user-select').value;
        const newPwd = document.getElementById('reset-password').value;

        if (!userId) { alert('请选择要重置的用户'); return; }
        if (newPwd.length < 6) { alert('新密码至少 6 位'); return; }
        if (!confirm('确定重置该用户密码？该用户将被强制重新登录。')) return;

        try {
            await DataStore.adminResetPassword(userId, newPwd);
        } catch (e) {
            alert('重置失败：' + e.message);
            return;
        }
        document.getElementById('reset-password').value = '';
        alert('已重置该用户密码。');
    },

    // ---------- 用户管理 ----------
    showUserAdminModal() {
        const modal = document.getElementById('user-admin-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        ['new-user-name', 'new-user-username', 'new-user-password', 'new-user-company', 'new-user-skills']
            .forEach(id => { document.getElementById(id).value = ''; });
        document.getElementById('new-user-role').value = 'business';
        this.renderUserAdminList();
    },

    hideUserAdminModal() {
        const modal = document.getElementById('user-admin-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    },

    renderUserAdminList() {
        const container = document.getElementById('user-admin-list');
        const roleName = { admin: '管理员', artist: '美工', business: '业务' };
        const users = DataStore.getUsers();

        if (!users.length) {
            container.innerHTML = '<p class="text-sm text-gray-400">暂无用户</p>';
            return;
        }

        container.innerHTML = users.map(u => {
            const extra = u.company ? ` · ${u.company}`
                : (u.skills && u.skills.length ? ` · ${u.skills.join('、')}` : '');
            const self = u.id === this.currentUser.id;
            const disabled = u.active === 0;
            return `
                <div class="flex items-center justify-between p-3 border border-gray-200 rounded-lg ${disabled ? 'bg-gray-100' : 'bg-white'}">
                    <div>
                        <div class="text-sm font-medium text-gray-800">
                            ${u.name}
                            <span class="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full ml-1">${roleName[u.role] || u.role}</span>
                            ${disabled ? '<span class="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full ml-1">已停用</span>' : ''}
                        </div>
                        <div class="text-xs text-gray-500 mt-1">用户名：${u.username || '—'}${extra}</div>
                    </div>
                    <button ${self ? 'disabled' : ''} onclick="App.toggleUserActive('${u.id}', ${disabled})"
                        class="text-xs px-3 py-1 rounded transition ${self ? 'text-gray-300 cursor-not-allowed'
                            : (disabled ? 'text-green-600 hover:bg-green-50' : 'text-red-500 hover:bg-red-50')}">
                        ${disabled ? '启用' : '停用'}
                    </button>
                </div>
            `;
        }).join('');
    },

    async createUser() {
        const data = {
            name: document.getElementById('new-user-name').value.trim(),
            username: document.getElementById('new-user-username').value.trim(),
            password: document.getElementById('new-user-password').value,
            role: document.getElementById('new-user-role').value,
            company: document.getElementById('new-user-company').value.trim(),
            skills: document.getElementById('new-user-skills').value.trim()
        };
        if (!data.name || !data.username || !data.password) {
            alert('请填写姓名、用户名和初始密码');
            return;
        }
        if (data.password.length < 6) { alert('初始密码至少 6 位'); return; }

        try {
            await DataStore.createUser(data);
        } catch (e) {
            alert('创建失败：' + e.message);
            return;
        }
        ['new-user-name', 'new-user-username', 'new-user-password', 'new-user-company', 'new-user-skills']
            .forEach(id => { document.getElementById(id).value = ''; });
        this.renderUserAdminList();
        this.populateAdminPersonOptions();
        alert('账号创建成功！');
    },

    async toggleUserActive(userId, makeActive) {
        const user = DataStore.getUser(userId);
        if (!user) return;
        if (!makeActive && !confirm(`确定停用「${user.name}」？该用户将被强制退出登录。`)) return;

        try {
            await DataStore.setUserActive(userId, makeActive);
        } catch (e) {
            alert('操作失败：' + e.message);
            return;
        }
        this.renderUserAdminList();
        this.populateAdminPersonOptions();
        this.renderAdminTaskOverview();
    },

    // 显示调整排期模态框
    showRescheduleModal(taskId) {
        this.currentTaskId = taskId;
        const task = DataStore.getTask(taskId);
        if (!task) return;
        
        const modal = document.getElementById('reschedule-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        
        // 显示当前排期
        const scheduleContainer = document.getElementById('current-schedule');
        if (task.schedule && task.schedule.length > 0) {
            scheduleContainer.innerHTML = task.schedule.map((s, index) => `
                <div class="flex items-center justify-between bg-gray-50 p-2 rounded">
                    <span class="text-sm">${s.date}: ${s.hours}小时</span>
                    <button onclick="App.removeScheduleItem(${index})" class="text-red-500 hover:text-red-700">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `).join('');
        } else {
            scheduleContainer.innerHTML = '<p class="text-sm text-gray-500">暂无排期</p>';
        }
        
        // 设置新日期默认值
        const today = new Date();
        today.setDate(today.getDate() + 1);
        document.getElementById('new-schedule-date').value = today.toISOString().split('T')[0];
        document.getElementById('new-schedule-hours').value = 4;
        
        // 存储当前排期数据
        this.tempSchedule = task.schedule ? [...task.schedule] : [];
    },

    // 隐藏调整排期模态框
    hideRescheduleModal() {
        const modal = document.getElementById('reschedule-modal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        this.currentTaskId = null;
        this.tempSchedule = null;
    },

    // 添加排期项
    addScheduleItem() {
        const date = document.getElementById('new-schedule-date').value;
        const hours = parseInt(document.getElementById('new-schedule-hours').value);
        
        if (!date || !hours || hours <= 0) {
            alert('请选择日期并输入有效工时');
            return;
        }
        
        this.tempSchedule.push({ date, hours });
        this.tempSchedule.sort((a, b) => a.date.localeCompare(b.date));
        
        // 更新显示
        const scheduleContainer = document.getElementById('current-schedule');
        scheduleContainer.innerHTML = this.tempSchedule.map((s, index) => `
            <div class="flex items-center justify-between bg-gray-50 p-2 rounded">
                <span class="text-sm">${s.date}: ${s.hours}小时</span>
                <button onclick="App.removeScheduleItem(${index})" class="text-red-500 hover:text-red-700">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
    },

    // 删除排期项
    removeScheduleItem(index) {
        this.tempSchedule.splice(index, 1);
        
        // 更新显示
        const scheduleContainer = document.getElementById('current-schedule');
        if (this.tempSchedule.length > 0) {
            scheduleContainer.innerHTML = this.tempSchedule.map((s, i) => `
                <div class="flex items-center justify-between bg-gray-50 p-2 rounded">
                    <span class="text-sm">${s.date}: ${s.hours}小时</span>
                    <button onclick="App.removeScheduleItem(${i})" class="text-red-500 hover:text-red-700">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `).join('');
        } else {
            scheduleContainer.innerHTML = '<p class="text-sm text-gray-500">暂无排期</p>';
        }
    },

    // 确认调整排期
    async confirmReschedule() {
        if (!this.tempSchedule) return;
        
        try {
            await DataStore.updateTask(this.currentTaskId, {
                schedule: this.tempSchedule
            });
        } catch (e) {
            alert('操作失败：' + e.message);
            return;
        }
        
        this.hideRescheduleModal();
        this.hideTaskDetail();
        this.initView();
        alert('排期已更新！');
    }
};

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => App.init());
