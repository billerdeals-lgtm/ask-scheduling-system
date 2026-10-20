// 数据管理模块（对接 Cloudflare Worker + D1）
// 说明：读操作同步读取内存缓存；写操作异步调用后端 API 并刷新缓存。
const DataStore = {
    token: null,
    currentUser: null,
    cache: { users: [], tasks: [], notifications: [] },
    workloads: {},

    /* ---------------- 网络层 ---------------- */
    async api(path, { method = 'GET', body } = {}) {
        const headers = { 'Content-Type': 'application/json' };
        if (this.token) headers['Authorization'] = 'Bearer ' + this.token;
        let res;
        try {
            res = await fetch(path, {
                method,
                headers,
                body: body !== undefined ? JSON.stringify(body) : undefined
            });
        } catch (e) {
            throw new Error('网络连接失败，请检查网络后重试');
        }
        let data = null;
        try { data = await res.json(); } catch (e) { /* 非 JSON */ }
        if (!res.ok) {
            const msg = (data && data.error) || ('请求失败（' + res.status + '）');
            if (res.status === 401) this.logoutLocal();
            throw new Error(msg);
        }
        return data || {};
    },

    /* ---------------- 登录 / 会话 ---------------- */
    async login(username, password) {
        const data = await this.api('/api/login', { method: 'POST', body: { username, password } });
        this.token = data.token;
        this.currentUser = data.user;
        localStorage.setItem('taskSystem_token', data.token);
        localStorage.setItem('taskSystem_currentUser', JSON.stringify(data.user));
        await this.loadAll();
        return data.user;
    },

    async restore() {
        const token = localStorage.getItem('taskSystem_token');
        const savedUser = localStorage.getItem('taskSystem_currentUser');
        if (!token || !savedUser) return null;
        this.token = token;
        this.currentUser = JSON.parse(savedUser);
        try {
            const me = await this.api('/api/me');
            this.currentUser = me.user;
            await this.loadAll();
            return this.currentUser;
        } catch (e) {
            this.logoutLocal();
            return null;
        }
    },

    async logout() {
        try { if (this.token) await this.api('/api/logout', { method: 'POST' }); } catch (e) { /* 忽略 */ }
        this.logoutLocal();
    },

    // 自助修改密码
    async changePassword(oldPassword, newPassword) {
        return this.api('/api/password', {
            method: 'POST',
            body: { old_password: oldPassword, new_password: newPassword }
        });
    },

    // 管理员重置他人密码
    async adminResetPassword(userId, newPassword) {
        return this.api('/api/users/' + userId + '/password', {
            method: 'POST',
            body: { new_password: newPassword }
        });
    },

    // 管理员创建账号
    async createUser(data) {
        const res = await this.api('/api/users', { method: 'POST', body: data });
        await this.refreshUsers();
        return res.user;
    },

    // 管理员启用/停用账号
    async setUserActive(userId, active) {
        const res = await this.api('/api/users/' + userId + '/active', {
            method: 'POST', body: { active: !!active }
        });
        await this.refreshUsers();
        return res;
    },

    /* ---------------- 附件 ---------------- */
    MAX_FILE_SIZE: 1024 * 1024, // 1MB

    async uploadFile(file) {
        const dataUrl = await new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result);
            fr.onerror = () => reject(new Error('读取文件失败'));
            fr.readAsDataURL(file);
        });
        const res = await this.api('/api/upload', {
            method: 'POST',
            body: { name: file.name, type: file.type, data: dataUrl }
        });
        return res.file;
    },

    async downloadBlob(key) {
        const headers = {};
        if (this.token) headers['Authorization'] = 'Bearer ' + this.token;
        const res = await fetch('/api/files/' + encodeURIComponent(key), { headers });
        if (!res.ok) throw new Error('下载失败（' + res.status + '）');
        return res.blob();
    },

    logoutLocal() {
        this.token = null;
        this.currentUser = null;
        this.cache = { users: [], tasks: [], notifications: [] };
        this.workloads = {};
        localStorage.removeItem('taskSystem_token');
        localStorage.removeItem('taskSystem_currentUser');
    },

    /* ---------------- 加载 / 刷新 ---------------- */
    async loadAll() {
        const [users, tasks, notifications] = await Promise.all([
            this.api('/api/users'),
            this.api('/api/tasks'),
            this.api('/api/notifications')
        ]);
        this.cache.users = users.users || [];
        this.cache.tasks = tasks.tasks || [];
        this.cache.notifications = notifications.notifications || [];
    },

    async refreshTasks() {
        const tasks = await this.api('/api/tasks');
        this.cache.tasks = tasks.tasks || [];
    },

    async refreshNotifications() {
        const notifications = await this.api('/api/notifications');
        this.cache.notifications = notifications.notifications || [];
    },

    async refreshUsers() {
        const data = await this.api('/api/users');
        this.cache.users = data.users || [];
    },

    replaceTask(task) {
        const i = this.cache.tasks.findIndex(t => t.id === task.id);
        if (i >= 0) this.cache.tasks[i] = task;
        else this.cache.tasks.unshift(task);
    },

    /* ---------------- 用户（同步读缓存） ---------------- */
    getUsers(role) {
        if (role) return this.cache.users.filter(u => u.role === role);
        return this.cache.users;
    },

    getUser(userId) {
        return this.cache.users.find(u => u.id === userId) || null;
    },

    /* ---------------- 任务（同步读缓存） ---------------- */
    getTasks(filters = {}) {
        let tasks = this.cache.tasks.slice();

        if (filters.artist_id) {
            tasks = tasks.filter(t => t.artist_id === filters.artist_id);
        }
        if (filters.business_id) {
            tasks = tasks.filter(t => t.business_id === filters.business_id);
        }
        if (filters.status) {
            if (filters.status === 'all') {
                // 不过滤
            } else if (filters.status === 'in_progress') {
                tasks = tasks.filter(t => ['in_progress', 'revision'].includes(t.status));
            } else {
                tasks = tasks.filter(t => t.status === filters.status);
            }
        }
        if (filters.date) {
            tasks = tasks.filter(t => t.schedule && t.schedule.some(s => s.date === filters.date));
        }
        if (filters.dateRange) {
            const { start, end } = filters.dateRange;
            tasks = tasks.filter(t =>
                t.schedule && t.schedule.some(s => s.date >= start && s.date <= end)
            );
        }
        return tasks;
    },

    getTask(taskId) {
        return this.cache.tasks.find(t => t.id === taskId) || null;
    },

    /* ---------------- 任务写操作（异步） ---------------- */
    async createTask(taskData) {
        const data = await this.api('/api/tasks', { method: 'POST', body: taskData });
        await Promise.all([this.refreshTasks(), this.refreshNotifications()]);
        return data.task;
    },

    async updateTask(taskId, updates) {
        const task = this.getTask(taskId);
        const body = task ? { ...updates, version: task.version } : { ...updates };
        const data = await this.api('/api/tasks/' + taskId, { method: 'PUT', body });
        this.replaceTask(data.task);
        return data.task;
    },

    async updateTaskStatus(taskId, newStatus, comment = '', userId = null) {
        const data = await this.api('/api/tasks/' + taskId + '/status', {
            method: 'POST', body: { status: newStatus, comment: comment || '' }
        });
        this.replaceTask(data.task);
        await this.refreshNotifications();
        return data.task;
    },

    async pauseTask(taskId, reason, userId) {
        const data = await this.api('/api/tasks/' + taskId + '/pause', {
            method: 'POST', body: { reason }
        });
        this.replaceTask(data.task);
        await this.refreshNotifications();
        return data.task;
    },

    async resumeTask(taskId, userId) {
        const data = await this.api('/api/tasks/' + taskId + '/resume', { method: 'POST' });
        this.replaceTask(data.task);
        await this.refreshNotifications();
        return data.task;
    },

    async transferTask(taskId, newArtistId, reason, userId) {
        const data = await this.api('/api/tasks/' + taskId + '/transfer', {
            method: 'POST', body: { artist_id: newArtistId, reason: reason || '' }
        });
        this.replaceTask(data.task);
        await this.refreshNotifications();
        return data.task;
    },

    /* ---------------- 通知 ---------------- */
    getNotifications(userId) {
        return this.cache.notifications.filter(n => n.user_id === userId);
    },

    getUnreadNotificationCount(userId) {
        return this.getNotifications(userId).filter(n => !n.read).length;
    },

    async markAllNotificationsRead(userId) {
        this.cache.notifications.forEach(n => { if (n.user_id === userId) n.read = true; });
        try { await this.api('/api/notifications/read', { method: 'POST' }); } catch (e) { /* 忽略 */ }
    },

    markNotificationRead(notificationId) {
        const n = this.cache.notifications.find(x => x.id === notificationId);
        if (n) n.read = true;
    },

    /* ---------------- 统计 / 负载 ---------------- */
    // 美工负载聚合（服务端计算，不含任务明细）
    async loadWorkloads() {
        const data = await this.api('/api/artists/workload');
        const map = {};
        (data.workloads || []).forEach(w => { map[w.artist_id] = w; });
        this.workloads = map;
    },

    getArtistWorkload(artistId) {
        return this.workloads[artistId] ||
            { artist_id: artistId, activeTaskCount: 0, totalEstimatedHours: 0, weekHours: 0, loadPercentage: 0 };
    },

    getArtistTasksForDate(artistId, date) {
        const tasks = this.getTasks({ artist_id: artistId, status: 'all' });
        return tasks.filter(t => t.schedule && t.schedule.some(s => s.date === date));
    },

    getTaskStats() {
        const tasks = this.getTasks();
        return {
            total: tasks.length,
            pending: tasks.filter(t => t.status === 'pending').length,
            scheduled: tasks.filter(t => t.status === 'scheduled').length,
            in_progress: tasks.filter(t => ['in_progress', 'revision'].includes(t.status)).length,
            paused: tasks.filter(t => t.status === 'paused').length,
            review: tasks.filter(t => t.status === 'review').length,
            completed: tasks.filter(t => t.status === 'completed').length
        };
    }
};
