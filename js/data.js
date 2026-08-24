// 数据管理模块
const DataStore = {
    // 默认用户数据
    defaultUsers: {
        admin: [
            { id: 'admin1', name: '张经理', role: 'admin' }
        ],
        artist: [
            { id: 'artist1', name: '张设计师', role: 'artist', skills: ['Logo', 'VI'] },
            { id: 'artist2', name: '李设计师', role: 'artist', skills: ['海报', ' Banner'] },
            { id: 'artist3', name: '王设计师', role: 'artist', skills: ['包装', '画册'] },
            { id: 'artist4', name: '赵设计师', role: 'artist', skills: ['名片', '宣传单'] },
            { id: 'artist5', name: '刘设计师', role: 'artist', skills: ['UI', '网页'] }
        ],
        business: [
            { id: 'biz1', name: '陈经理', role: 'business', company: '公司A' },
            { id: 'biz2', name: '周经理', role: 'business', company: '公司B' },
            { id: 'biz3', name: '吴经理', role: 'business', company: '公司C' }
        ]
    },

    // 默认任务数据 - 每个状态都有测试数据（以王设计师为例）
    defaultTasks: [
        // 待接单任务
        {
            id: 'task001',
            title: '新品牌Logo设计',
            description: '为公司A设计全新的品牌Logo，要求简洁现代，体现科技感',
            type: 'Logo',
            priority: 'P0',
            status: 'pending',
            artist_id: null,
            business_id: 'biz1',
            created_at: '2026-08-20',
            deadline: '2026-08-28',
            estimated_hours: 16,
            actual_hours: 0,
            paused_at: null,
            pause_reason: null,
            schedule: [],
            comments: [],
            attachments: ['参考图片1.jpg', '参考图片2.jpg']
        },
        // 已排期任务
        {
            id: 'task002',
            title: '产品海报设计',
            description: '为新产品设计宣传海报，用于线上推广',
            type: '海报',
            priority: 'P1',
            status: 'scheduled',
            artist_id: 'artist3',
            business_id: 'biz1',
            created_at: '2026-08-22',
            deadline: '2026-08-30',
            estimated_hours: 8,
            actual_hours: 0,
            paused_at: null,
            pause_reason: null,
            schedule: [
                { date: '2026-08-27', hours: 4 },
                { date: '2026-08-28', hours: 4 }
            ],
            comments: [],
            attachments: []
        },
        // 已排期任务2
        {
            id: 'task003',
            title: '名片设计',
            description: '为新入职员工设计名片',
            type: '名片',
            priority: 'P2',
            status: 'scheduled',
            artist_id: 'artist3',
            business_id: 'biz2',
            created_at: '2026-08-23',
            deadline: '2026-09-01',
            estimated_hours: 4,
            actual_hours: 0,
            paused_at: null,
            pause_reason: null,
            schedule: [
                { date: '2026-08-29', hours: 4 }
            ],
            comments: [],
            attachments: []
        },
        // 进行中任务
        {
            id: 'task004',
            title: '产品包装设计',
            description: '为新品设计外包装，需要体现产品特点',
            type: '包装',
            priority: 'P1',
            status: 'in_progress',
            artist_id: 'artist3',
            business_id: 'biz2',
            created_at: '2026-08-18',
            deadline: '2026-08-29',
            estimated_hours: 24,
            actual_hours: 12,
            paused_at: null,
            pause_reason: null,
            schedule: [
                { date: '2026-08-25', hours: 8 },
                { date: '2026-08-26', hours: 4 }
            ],
            comments: [
                { user: 'biz2', content: '请在设计中突出产品的环保特性', time: '2026-08-18 14:00' }
            ],
            attachments: ['产品照片.jpg']
        },
        // 已暂停任务
        {
            id: 'task007',
            title: '活动展架设计',
            description: '为线下活动设计展架，需要突出活动主题',
            type: '展架',
            priority: 'P2',
            status: 'paused',
            artist_id: 'artist3',
            business_id: 'biz1',
            created_at: '2026-08-19',
            deadline: '2026-09-05',
            estimated_hours: 8,
            actual_hours: 2,
            paused_at: '2026-08-24 10:00',
            pause_reason: '等待客户提供活动详细信息',
            schedule: [
                { date: '2026-08-28', hours: 4 },
                { date: '2026-08-29', hours: 4 }
            ],
            comments: [
                { user: 'artist3', content: '任务暂停：等待客户提供活动详细信息', time: '2026-08-24 10:00' }
            ],
            attachments: []
        },
        // 修改中任务
        {
            id: 'task008',
            title: '企业文化墙设计',
            description: '设计公司文化墙，展示企业价值观和发展历程',
            type: '文化墙',
            priority: 'P1',
            status: 'revision',
            artist_id: 'artist3',
            business_id: 'biz3',
            created_at: '2026-08-17',
            deadline: '2026-08-28',
            estimated_hours: 16,
            actual_hours: 10,
            paused_at: null,
            pause_reason: null,
            schedule: [
                { date: '2026-08-25', hours: 4 },
                { date: '2026-08-26', hours: 2 }
            ],
            comments: [
                { user: 'biz3', content: '配色方案需要调整，建议使用公司主色调', time: '2026-08-23 15:00' },
                { user: 'artist3', content: '好的，我会重新调整配色', time: '2026-08-23 15:30' }
            ],
            attachments: ['初稿v1.jpg']
        },
        // 验收中任务
        {
            id: 'task009',
            title: '产品说明书设计',
            description: '设计新产品使用说明书',
            type: '说明书',
            priority: 'P2',
            status: 'review',
            artist_id: 'artist3',
            business_id: 'biz1',
            created_at: '2026-08-16',
            deadline: '2026-08-26',
            estimated_hours: 12,
            actual_hours: 11,
            paused_at: null,
            pause_reason: null,
            schedule: [
                { date: '2026-08-25', hours: 6 }
            ],
            comments: [],
            attachments: ['说明书终稿.pdf']
        },
        // 已完成任务
        {
            id: 'task005',
            title: '宣传单设计',
            description: '为线下活动设计宣传单页',
            type: '宣传单',
            priority: 'P3',
            status: 'completed',
            artist_id: 'artist3',
            business_id: 'biz3',
            created_at: '2026-08-15',
            deadline: '2026-08-22',
            estimated_hours: 6,
            actual_hours: 5,
            paused_at: null,
            pause_reason: null,
            schedule: [
                { date: '2026-08-20', hours: 5 }
            ],
            comments: [],
            attachments: []
        },
        // 已完成任务2
        {
            id: 'task010',
            title: '节日海报设计',
            description: '为中秋节设计节日海报',
            type: '海报',
            priority: 'P2',
            status: 'completed',
            artist_id: 'artist3',
            business_id: 'biz2',
            created_at: '2026-08-10',
            deadline: '2026-08-18',
            estimated_hours: 8,
            actual_hours: 7,
            paused_at: null,
            pause_reason: null,
            schedule: [
                { date: '2026-08-15', hours: 4 },
                { date: '2026-08-16', hours: 3 }
            ],
            comments: [],
            attachments: []
        }
    ],

    // 默认通知数据
    defaultNotifications: [
        {
            id: 'notif001',
            user_id: 'artist1',
            title: '新任务分配',
            content: '您有一个新任务：新品牌Logo设计',
            time: '2026-08-20 09:00',
            read: false
        },
        {
            id: 'notif002',
            user_id: 'biz1',
            title: '任务状态更新',
            content: '新品牌Logo设计 已开始制作',
            time: '2026-08-20 11:00',
            read: true
        }
    ],

    // 初始化数据
    init() {
        // 检查是否有用户数据，如果没有则加载默认数据
        const users = localStorage.getItem('taskSystem_users');
        if (!users || JSON.parse(users).artist.length === 0) {
            localStorage.setItem('taskSystem_users', JSON.stringify(this.defaultUsers));
            localStorage.setItem('taskSystem_tasks', JSON.stringify(this.defaultTasks));
            localStorage.setItem('taskSystem_notifications', JSON.stringify(this.defaultNotifications));
            localStorage.setItem('taskSystem_initialized', 'true');
        }
    },

    // 获取用户列表
    getUsers(role) {
        const users = JSON.parse(localStorage.getItem('taskSystem_users') || '{}');
        if (role) {
            return users[role] || [];
        }
        return users;
    },

    // 获取单个用户
    getUser(userId) {
        const users = JSON.parse(localStorage.getItem('taskSystem_users') || '{}');
        for (const role of Object.keys(users)) {
            const user = users[role].find(u => u.id === userId);
            if (user) return user;
        }
        return null;
    },

    // 获取任务列表
    getTasks(filters = {}) {
        let tasks = JSON.parse(localStorage.getItem('taskSystem_tasks') || '[]');
        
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
            tasks = tasks.filter(t => 
                t.schedule && t.schedule.some(s => s.date === filters.date)
            );
        }
        if (filters.dateRange) {
            const { start, end } = filters.dateRange;
            tasks = tasks.filter(t => 
                t.schedule && t.schedule.some(s => s.date >= start && s.date <= end)
            );
        }
        
        return tasks;
    },

    // 获取单个任务
    getTask(taskId) {
        const tasks = JSON.parse(localStorage.getItem('taskSystem_tasks') || '[]');
        return tasks.find(t => t.id === taskId);
    },

    // 创建任务
    createTask(taskData) {
        const tasks = JSON.parse(localStorage.getItem('taskSystem_tasks') || '[]');
        const newTask = {
            id: 'task' + Date.now(),
            ...taskData,
            status: taskData.artist_id ? 'scheduled' : 'pending',
            created_at: new Date().toISOString().split('T')[0],
            actual_hours: 0,
            schedule: taskData.artist_id ? this.generateSchedule(taskData) : [],
            comments: [],
            attachments: taskData.attachments || []
        };
        tasks.push(newTask);
        localStorage.setItem('taskSystem_tasks', JSON.stringify(tasks));
        
        // 创建通知
        if (taskData.artist_id) {
            this.createNotification({
                user_id: taskData.artist_id,
                title: '新任务分配',
                content: `您有一个新任务：${taskData.title}`
            });
        }
        
        return newTask;
    },

    // 更新任务
    updateTask(taskId, updates) {
        const tasks = JSON.parse(localStorage.getItem('taskSystem_tasks') || '[]');
        const index = tasks.findIndex(t => t.id === taskId);
        if (index !== -1) {
            tasks[index] = { ...tasks[index], ...updates };
            localStorage.setItem('taskSystem_tasks', JSON.stringify(tasks));
            return tasks[index];
        }
        return null;
    },

    // 更新任务状态
    updateTaskStatus(taskId, newStatus, comment = '', userId = null) {
        const task = this.getTask(taskId);
        if (!task) return null;
        
        const updates = { status: newStatus };
        
        // 添加评论
        if (comment) {
            updates.comments = [
                ...(task.comments || []),
                {
                    user: userId || task.artist_id || task.business_id,
                    content: comment,
                    time: new Date().toLocaleString('zh-CN')
                }
            ];
        }
        
        // 如果状态变为completed，设置完成时间
        if (newStatus === 'completed') {
            updates.completed_at = new Date().toISOString().split('T')[0];
        }
        
        // 如果状态变为paused，设置暂停时间
        if (newStatus === 'paused') {
            updates.paused_at = new Date().toLocaleString('zh-CN');
        }
        
        // 如果从paused恢复，清除暂停信息
        if (task.status === 'paused' && newStatus !== 'paused') {
            updates.paused_at = null;
            updates.pause_reason = null;
        }
        
        return this.updateTask(taskId, updates);
    },

    // 暂停任务
    pauseTask(taskId, reason, userId) {
        const task = this.getTask(taskId);
        if (!task) return null;
        
        const updates = {
            status: 'paused',
            paused_at: new Date().toLocaleString('zh-CN'),
            pause_reason: reason
        };
        
        // 添加评论
        if (reason) {
            updates.comments = [
                ...(task.comments || []),
                {
                    user: userId,
                    content: `任务暂停：${reason}`,
                    time: new Date().toLocaleString('zh-CN')
                }
            ];
        }
        
        return this.updateTask(taskId, updates);
    },

    // 恢复任务
    resumeTask(taskId, userId) {
        const task = this.getTask(taskId);
        if (!task || task.status !== 'paused') return null;
        
        const updates = {
            status: 'in_progress',
            paused_at: null,
            pause_reason: null
        };
        
        // 添加评论
        updates.comments = [
            ...(task.comments || []),
            {
                user: userId,
                content: '任务已恢复',
                time: new Date().toLocaleString('zh-CN')
            }
        ];
        
        return this.updateTask(taskId, updates);
    },

    // 转移任务
    transferTask(taskId, newArtistId, reason, userId) {
        const task = this.getTask(taskId);
        if (!task) return null;
        
        const newArtist = this.getUser(newArtistId);
        const updates = {
            artist_id: newArtistId,
            status: 'scheduled'
        };
        
        // 重新生成排期
        if (task.estimated_hours) {
            updates.schedule = this.generateSchedule({ ...task, artist_id: newArtistId });
        }
        
        // 添加评论
        const comment = reason ? `任务转移给${newArtist ? newArtist.name : '未知'}：${reason}` : `任务转移给${newArtist ? newArtist.name : '未知'}`;
        updates.comments = [
            ...(task.comments || []),
            {
                user: userId,
                content: comment,
                time: new Date().toLocaleString('zh-CN')
            }
        ];
        
        // 通知新美工
        this.createNotification({
            user_id: newArtistId,
            title: '任务转移',
            content: `您有一个新任务：${task.title}（从其他美工转移）`
        });
        
        // 通知需求方
        if (task.business_id) {
            this.createNotification({
                user_id: task.business_id,
                title: '任务转移通知',
                content: `任务"${task.title}"已转移给${newArtist ? newArtist.name : '其他美工'}`
            });
        }
        
        return this.updateTask(taskId, updates);
    },

    // 生成排期
    generateSchedule(task) {
        if (!task.artist_id || !task.estimated_hours) return [];
        
        const schedule = [];
        let remainingHours = task.estimated_hours;
        const today = new Date();
        let currentDate = new Date(today);
        currentDate.setDate(currentDate.getDate() + 1); // 从明天开始排期
        
        while (remainingHours > 0) {
            const dayHours = Math.min(8, remainingHours);
            schedule.push({
                date: currentDate.toISOString().split('T')[0],
                hours: dayHours
            });
            remainingHours -= dayHours;
            currentDate.setDate(currentDate.getDate() + 1);
            
            // 防止无限循环
            if (schedule.length > 30) break;
        }
        
        return schedule;
    },

    // 获取美工的工作负载
    getArtistWorkload(artistId) {
        const tasks = this.getTasks({ artist_id: artistId });
        const activeTasks = tasks.filter(t => !['completed', 'pending'].includes(t.status));
        const totalEstimatedHours = activeTasks.reduce((sum, t) => sum + (t.estimated_hours || 0), 0);
        const today = new Date();
        
        // 计算当前周的工时
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay() + 1);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 4);
        
        let weekHours = 0;
        activeTasks.forEach(task => {
            if (task.schedule) {
                task.schedule.forEach(s => {
                    const scheduleDate = new Date(s.date);
                    if (scheduleDate >= weekStart && scheduleDate <= weekEnd) {
                        weekHours += s.hours;
                    }
                });
            }
        });
        
        return {
            activeTaskCount: activeTasks.length,
            totalEstimatedHours,
            weekHours,
            loadPercentage: Math.min(100, Math.round((weekHours / 40) * 100))
        };
    },

    // 获取美工某天的任务
    getArtistTasksForDate(artistId, date) {
        const tasks = this.getTasks({ artist_id: artistId, status: 'all' });
        return tasks.filter(t => 
            t.schedule && t.schedule.some(s => s.date === date)
        );
    },

    // 获取任务列表（按状态统计）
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
    },

    // 获取通知
    getNotifications(userId) {
        const notifications = JSON.parse(localStorage.getItem('taskSystem_notifications') || '[]');
        return notifications.filter(n => n.user_id === userId);
    },

    // 获取未读通知数
    getUnreadNotificationCount(userId) {
        const notifications = this.getNotifications(userId);
        return notifications.filter(n => !n.read).length;
    },

    // 创建通知
    createNotification(data) {
        const notifications = JSON.parse(localStorage.getItem('taskSystem_notifications') || '[]');
        const newNotification = {
            id: 'notif' + Date.now(),
            ...data,
            time: new Date().toLocaleString('zh-CN'),
            read: false
        };
        notifications.push(newNotification);
        localStorage.setItem('taskSystem_notifications', JSON.stringify(notifications));
        return newNotification;
    },

    // 标记通知已读
    markNotificationRead(notificationId) {
        const notifications = JSON.parse(localStorage.getItem('taskSystem_notifications') || '[]');
        const index = notifications.findIndex(n => n.id === notificationId);
        if (index !== -1) {
            notifications[index].read = true;
            localStorage.setItem('taskSystem_notifications', JSON.stringify(notifications));
        }
    },

    // 标记所有通知已读
    markAllNotificationsRead(userId) {
        const notifications = JSON.parse(localStorage.getItem('taskSystem_notifications') || '[]');
        notifications.forEach(n => {
            if (n.user_id === userId) {
                n.read = true;
            }
        });
        localStorage.setItem('taskSystem_notifications', JSON.stringify(notifications));
    },

    // 清除所有数据
    clearAll() {
        localStorage.removeItem('taskSystem_initialized');
        localStorage.removeItem('taskSystem_users');
        localStorage.removeItem('taskSystem_tasks');
        localStorage.removeItem('taskSystem_notifications');
    }
};

// 初始化数据
DataStore.init();
