// البيانات الأولية للنظام والاتصال بـ Supabase
const SUPABASE_URL = 'https://rvpdfbpuxkodilagomvh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2cGRmYnB1eGtvZGlsYWdvbXZoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyMDc1NjgsImV4cCI6MjA4Mzc4MzU2OH0.qrxUtMLM4X4osF9U3nRix_cvNA4NOqDmRmeiw-K7K3Q';

// تهيئة Supabase client
let supabaseClient;

// هيكل بيانات النظام (للحالات المؤقتة)
const systemData = {
    users: [],
    tasks: [],
    evaluations: [],
    jobDescriptions: [],
    announcements: [],
    notifications: [],
    currentUser: null
};

// معايير التقييم وأوزانها (محسنة بناءً على معايير عالمية)
const evaluationCriteria = {
    discipline: { name: "الانضباط", weight: 0.20, description: "الالتزام بالمواعيد واللوائح" },
    quality: { name: "جودة العمل", weight: 0.25, description: "دقة وإتقان العمل المنجز" },
    achievement: { name: "معدل الإنجاز", weight: 0.20, description: "القدرة على إنهاء المهام في الوقت المحدد" },
    efficiency: { name: "كفاءة الوقت", weight: 0.15, description: "استغلال الوقت بشكل أمثل" },
    teamwork: { name: "العمل مع الفريق", weight: 0.10, description: "التعاون والدعم للزملاء" },
    integrity: { name: "الأمانة المهنية", weight: 0.10, description: "الصدق والنزاهة في العمل" }
};

// معاملات التصحيح العالمية
const CORRECTION_FACTORS = {
    overdueTask: 0.8,      // تخفيض 20% للمهام المتأخرة
    difficultyAssistance: 0.9, // تخفيض 10% للمهام التي تحتاج مساعدة
    earlyCompletion: 1.0,  // ✅ تغيير من 1.1 إلى 1.0 (عدم زيادة فوق 100%)
    highQuality: 1.0,     // ✅ تغيير من 1.15 إلى 1.0 (عدم زيادة فوق 100%)
    excellentTeamwork: 1.0 // ✅ تغيير من 1.1 إلى 1.0 (عدم زيادة فوق 100%)
}

// تهيئة النظام عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', async function() {
    await initApp();
    
    // إعداد معالجي الأحداث
    setupEventListeners();
    
    // عرض صفحة تسجيل الدخول افتراضياً
    showPage('loginPage');
    
    // تحميل البيانات المحلية إذا كانت موجودة
    checkLocalData();
});

// تحميل البيانات المحلية
function checkLocalData() {
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        try {
            const user = JSON.parse(savedUser);
            if (user && user.id) {
                systemData.currentUser = user;
                
                // تحديث اسم المستخدم في الواجهة إذا كان مسجلاً
                if (user.type === 'manager') {
                    document.getElementById('managerName').textContent = user.name;
                } else if (user.type === 'employee') {
                    document.getElementById('employeeName').textContent = user.name;
                }
            }
        } catch (e) {
            console.error('خطأ في تحميل بيانات المستخدم:', e);
        }
    }
}

// تهيئة التطبيق وفحص الاتصال بـ Supabase
async function initApp() {
    try {
        console.log('جاري الاتصال بقاعدة البيانات...');
        
        // تحقق من وجود Supabase في الصفحة
        if (typeof supabase === 'undefined') {
            console.error('مكتبة Supabase غير محملة. تأكد من إضافة السكربت في HTML.');
            alert('خطأ: مكتبة Supabase غير محملة. يرجى تحديث الصفحة.');
            return;
        }
        
        // تهيئة Supabase client
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        
        // اختبار الاتصال
        const { data, error } = await supabaseClient
            .from('users')
            .select('count')
            .limit(1);
        
        if (error) {
            console.error('خطأ في الاتصال بقاعدة البيانات:', error);
            alert('تعذر الاتصال بقاعدة البيانات. سيتم العمل بالنظام المحلي.');
            
            // تحميل البيانات من التخزين المحلي كنسخة احتياطية
            loadFromLocalStorage();
        } else {
            console.log('تم الاتصال بقاعدة البيانات بنجاح');
            
            // تحميل البيانات من Supabase
            await loadAllDataFromSupabase();
        }
    } catch (error) {
        console.error('خطأ في تهيئة التطبيق:', error);
        alert('خطأ في تهيئة التطبيق. سيتم العمل بالنظام المحلي.');
        
        // استخدام البيانات المحلية في حالة الفشل
        loadFromLocalStorage();
    }
}

// إعداد معالجي الأحداث
function setupEventListeners() {
    // أحداث تسجيل الدخول
    document.getElementById('loginBtn')?.addEventListener('click', login);
    document.getElementById('showRegister')?.addEventListener('click', function(e) {
        e.preventDefault();
        showPage('registerPage');
    });
    
    // أحداث التسجيل
    document.getElementById('registerBtn')?.addEventListener('click', register);
    document.getElementById('backToLogin')?.addEventListener('click', function() {
        showPage('loginPage');
    });
    
    // أحداث تسجيل الخروج
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
    document.getElementById('employeeLogoutBtn')?.addEventListener('click', logout);
    
    // أحداث عرض/إخفاء كلمة المرور
    setupPasswordToggles();
    
    // أحداث الشريط الجانبي للمدير
    document.querySelectorAll('.manager-container .sidebar nav li').forEach(item => {
        item.addEventListener('click', function() {
            const section = this.getAttribute('data-section');
            showManagerSection(section);
            
            // تحديث الحالة النشطة
            document.querySelectorAll('.manager-container .sidebar nav li').forEach(li => li.classList.remove('active'));
            this.classList.add('active');
        });
    });
    
    // أحداث الشريط الجانبي للموظف
    document.querySelectorAll('.employee-container .sidebar nav li').forEach(item => {
        item.addEventListener('click', function() {
            const section = this.getAttribute('data-section');
            showEmployeeSection(section);
            
            // تحديث الحالة النشطة
            document.querySelectorAll('.employee-container .sidebar nav li').forEach(li => li.classList.remove('active'));
            this.classList.add('active');
        });
    });
    
    // أحداث الأزرار السريعة
    document.querySelectorAll('.action-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const section = this.getAttribute('data-section');
            if (section) {
                showManagerSection(section);
                
                // تحديث الحالة النشطة في الشريط الجانبي
                document.querySelectorAll('.manager-container .sidebar nav li').forEach(li => li.classList.remove('active'));
                const navItem = document.querySelector(`.manager-container .sidebar nav li[data-section="${section}"]`);
                if (navItem) navItem.classList.add('active');
            }
        });
    });
    
    // أحداث فلتر المهام للموظف
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const status = this.getAttribute('data-status');
            
            // تحديث الحالة النشطة
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            // تصفية المهام
            filterEmployeeTasks(status);
        });
    });
    
    // أحداث إضافة مهمة
    document.getElementById('addTaskBtn')?.addEventListener('click', addTask);
    
    // أحداث إضافة موظف
    document.getElementById('addEmployeeBtn')?.addEventListener('click', showAddEmployeeModal);
    
    // أحداث إنشاء التقرير
    document.getElementById('generateReportBtn')?.addEventListener('click', generateReport);
    
    // أحداث تصدير التقرير
    document.getElementById('exportReportBtn')?.addEventListener('click', exportReport);
    
    // أحداث حفظ الوصف الوظيفي
    document.getElementById('saveJobDescBtn')?.addEventListener('click', saveJobDescription);
    document.getElementById('updateJobDescBtn')?.addEventListener('click', updateJobDescription);
    
    // أحداث إضافة إعلان
    document.getElementById('addAnnouncementBtn')?.addEventListener('click', addAnnouncement);
    
    // أحداث النوافذ المنبثقة
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            this.closest('.modal').style.display = 'none';
        });
    });
    
    // إغلاق النافذة المنبثقة عند النقر خارجها
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });
    
    // تحديث قيمة وزن المهمة
    const taskWeightInput = document.getElementById('taskWeight');
    if (taskWeightInput) {
        taskWeightInput.addEventListener('input', function() {
            const value = parseInt(this.value);
            let label = '';
            
            if (value <= 3) label = 'منخفضة';
            else if (value <= 7) label = 'متوسطة';
            else label = 'عالية';
            
            const weightValueElement = document.getElementById('weightValue');
            if (weightValueElement) {
                weightValueElement.textContent = `${value} (${label})`;
            }
        });
    }
    
    // تحديث معايير التقييم للمهمة
    const criteriaSliders = ['taskDiscipline', 'taskQuality', 'taskAchievement', 'taskEfficiency', 'taskTeamwork', 'taskIntegrity'];
    criteriaSliders.forEach(sliderId => {
        const slider = document.getElementById(sliderId);
        if (slider) {
            slider.addEventListener('input', function() {
                const value = parseInt(this.value);
                const valueElement = document.getElementById(sliderId.replace('task', '').toLowerCase() + 'Value');
                if (valueElement) {
                    valueElement.textContent = value + '%';
                }
                updateTaskEvaluationPreview();
            });
        }
    });
    
    // تحديث قائمة الموظفين عند تغيير نوع التقرير
    const reportTypeSelect = document.getElementById('reportType');
    if (reportTypeSelect) {
        reportTypeSelect.addEventListener('change', updateReportPeriods);
    }
    
    // تحديث قائمة الموظفين في نموذج الوصف الوظيفي
    const jobDescEmployeeSelect = document.getElementById('jobDescEmployee');
    if (jobDescEmployeeSelect) {
        jobDescEmployeeSelect.addEventListener('change', function() {
            const employeeId = parseInt(this.value);
            if (employeeId) {
                loadJobDescriptionForEmployee(employeeId);
            }
        });
    }
    
    // إضافة أحداث للأزرار في ملف الموظف الشخصي
    document.getElementById('updateProfileBtn')?.addEventListener('click', updateEmployeeProfileData);
    document.getElementById('changePasswordBtn')?.addEventListener('click', changeEmployeePassword);
    document.getElementById('downloadReportBtn')?.addEventListener('click', downloadEmployeeReport);
    
    // إضافة أحداث للأزرار في ملف المدير الشخصي
    document.getElementById('updateManagerProfileBtn')?.addEventListener('click', updateManagerProfileData);
    document.getElementById('changeManagerPasswordBtn')?.addEventListener('click', changeManagerPassword);
    document.getElementById('updateSystemSettingsBtn')?.addEventListener('click', updateSystemSettings);
    
    // أحداث الإشعارات
    setupNotificationEvents();
    
    // إضافة أحداث لتحديث الرسوم البيانية عند تغيير الحجم
    window.addEventListener('resize', function() {
        if (window.dashboardChart1) updateDashboardCharts();
        if (window.empPerformanceChart) updateEmployeePerformanceChart();
    });
    
    // أحداث فلتر التاريخ في صفحة أداء الموظف
    const performanceDateFilter = document.getElementById('performanceDateFilter');
    if (performanceDateFilter) {
        performanceDateFilter.addEventListener('change', function() {
            updateTaskEvaluationsList(systemData.currentUser.id, systemData.evaluations);
        });
    }
    
    // إضافة حدث للنسخ الاحتياطي التلقائي
    window.addEventListener('beforeunload', function() {
        saveToLocalStorage();
    });
    
    // إضافة حدث لزر تحديث البيانات
    document.getElementById('refreshDataBtn')?.addEventListener('click', async function() {
        if (systemData.currentUser?.type === 'manager') {
            await updateManagerDashboard();
            alert('تم تحديث البيانات بنجاح!');
        }
    });
}

// إعداد أحداث عرض/إخفاء كلمة المرور
function setupPasswordToggles() {
    const toggleButtons = [
        { id: 'toggleLoginPassword', target: 'loginPassword' },
        { id: 'toggleRegPassword', target: 'regPassword' },
        { id: 'toggleConfirmPassword', target: 'regConfirmPassword' },
        { id: 'toggleCurrentManagerPassword', target: 'currentManagerPassword' },
        { id: 'toggleNewManagerPassword', target: 'newManagerPassword' },
        { id: 'toggleConfirmManagerPassword', target: 'confirmManagerPassword' },
        { id: 'toggleCurrentPassword', target: 'currentPassword' },
        { id: 'toggleNewPassword', target: 'newPassword' },
        { id: 'toggleConfirmPasswordEmp', target: 'confirmPassword' }
    ];
    
    toggleButtons.forEach(btn => {
        const toggleBtn = document.getElementById(btn.id);
        if (toggleBtn) {
            toggleBtn.addEventListener('click', function() {
                const passwordInput = document.getElementById(btn.target);
                if (passwordInput && passwordInput.type === 'password') {
                    passwordInput.type = 'text';
                    this.innerHTML = '<i class="fas fa-eye-slash"></i>';
                } else if (passwordInput) {
                    passwordInput.type = 'password';
                    this.innerHTML = '<i class="fas fa-eye"></i>';
                }
            });
        }
    });
}

// إعداد أحداث الإشعارات
function setupNotificationEvents() {
    // إشعارات المدير
    const managerBell = document.getElementById('managerNotificationBell');
    if (managerBell) {
        managerBell.addEventListener('click', function(e) {
            e.stopPropagation();
            const notifications = document.getElementById('managerNotifications');
            if (notifications) {
                notifications.classList.toggle('show');
                loadNotifications('manager');
            }
        });
    }
    
    // إشعارات الموظف
    const employeeBell = document.getElementById('employeeNotificationBell');
    if (employeeBell) {
        employeeBell.addEventListener('click', function(e) {
            e.stopPropagation();
            const notifications = document.getElementById('employeeNotifications');
            if (notifications) {
                notifications.classList.toggle('show');
                loadNotifications('employee');
            }
        });
    }
    
    // إغلاق الإشعارات عند النقر خارجها
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.notification-bell') && !e.target.closest('.notifications-container')) {
            document.querySelectorAll('.notifications-container').forEach(container => {
                container.classList.remove('show');
            });
        }
    });
    
    // أحداث أزرار الإشعارات
    document.getElementById('markAllRead')?.addEventListener('click', markAllNotificationsAsRead);
    document.getElementById('clearNotifications')?.addEventListener('click', clearAllNotifications);
    document.getElementById('empMarkAllRead')?.addEventListener('click', markAllNotificationsAsRead);
    document.getElementById('empClearNotifications')?.addEventListener('click', clearAllNotifications);
}

// تسجيل الدخول
async function login() {
    const email = document.getElementById('loginEmail')?.value;
    const password = document.getElementById('loginPassword')?.value;
    const userType = document.getElementById('userType')?.value;
    
    if (!email || !password) {
        alert('يرجى ملء جميع الحقول');
        return;
    }
    
    try {
        // البحث عن المستخدم في Supabase
        const { data: users, error } = await supabaseClient
            .from('users')
            .select('*')
            .eq('email', email)
            .eq('password', password)
            .eq('type', userType);
        
        if (error) {
            console.error('خطأ في تسجيل الدخول:', error);
            alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            return;
        }
        
        if (users && users.length > 0) {
            const user = users[0];
            systemData.currentUser = user;
            
            // حفظ بيانات المستخدم في التخزين المحلي للجلسة
            localStorage.setItem('currentUser', JSON.stringify(user));
            
            // تحميل الإشعارات
            await loadNotifications(user.type);
            
            if (user.type === 'manager') {
                showManagerDashboard();
                document.getElementById('managerName').textContent = user.name;
            } else {
                showEmployeeDashboard();
                document.getElementById('employeeName').textContent = user.name;
            }
        } else {
            alert('بيانات الدخول غير صحيحة. يرجى المحاولة مرة أخرى.');
        }
    } catch (error) {
        console.error('خطأ في تسجيل الدخول:', error);
        alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
        
        // المحاولة باستخدام البيانات المحلية
        const user = systemData.users.find(u => u.email === email && u.password === password && u.type === userType);
        if (user) {
            systemData.currentUser = user;
            if (user.type === 'manager') {
                showManagerDashboard();
                document.getElementById('managerName').textContent = user.name;
            } else {
                showEmployeeDashboard();
                document.getElementById('employeeName').textContent = user.name;
            }
        } else {
            alert('بيانات الدخول غير صحيحة. يرجى المحاولة مرة أخرى.');
        }
    }
}

// التسجيل (إنشاء حساب جديد)
async function register() {
    const name = document.getElementById('regName')?.value;
    const email = document.getElementById('regEmail')?.value;
    const password = document.getElementById('regPassword')?.value;
    const confirmPassword = document.getElementById('regConfirmPassword')?.value;
    const userType = document.getElementById('regUserType')?.value;
    const department = document.getElementById('regDepartment')?.value;
    
    // التحقق من البيانات
    if (!name || !email || !password || !confirmPassword) {
        alert('يرجى ملء جميع الحقول الإلزامية');
        return;
    }
    
    if (password !== confirmPassword) {
        alert('كلمتا المرور غير متطابقتين');
        return;
    }
    
    // التحقق من صحة البريد الإلكتروني
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        alert('البريد الإلكتروني غير صالح');
        return;
    }
    
    try {
        // التحقق من عدم وجود حساب بنفس البريد الإلكتروني
        const { data: existingUsers, error: checkError } = await supabaseClient
            .from('users')
            .select('id')
            .eq('email', email);
        
        if (checkError) {
            console.error('خطأ في التحقق من البريد الإلكتروني:', checkError);
            alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            return;
        }
        
        if (existingUsers && existingUsers.length > 0) {
            alert('هذا البريد الإلكتروني مستخدم بالفعل');
            return;
        }
        
        // إنشاء حساب جديد
        const newUser = {
            name: name,
            email: email,
            password: password,
            type: userType,
            department: department,
            hire_date: new Date().toISOString().split('T')[0]
        };
        
        // إدراج المستخدم في Supabase
        const { data: insertedUser, error: insertError } = await supabaseClient
            .from('users')
            .insert([newUser])
            .select();
        
        if (insertError) {
            console.error('خطأ في إنشاء الحساب:', insertError);
            alert('خطأ في إنشاء الحساب. حاول مرة أخرى.');
            return;
        }
        
        // تحديث البيانات المحلية
        if (insertedUser && insertedUser.length > 0) {
            const userWithId = {
                id: insertedUser[0].id,
                ...newUser
            };
            
            systemData.users.push(userWithId);
            saveToLocalStorage();
        }
        
        alert('تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول.');
        showPage('loginPage');
        
        // تنظيف النموذج
        document.getElementById('regName').value = '';
        document.getElementById('regEmail').value = '';
        document.getElementById('regPassword').value = '';
        document.getElementById('regConfirmPassword').value = '';
        
    } catch (error) {
        console.error('خطأ في التسجيل:', error);
        alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
        
        // المحاولة باستخدام البيانات المحلية
        if (systemData.users.some(u => u.email === email)) {
            alert('هذا البريد الإلكتروني مستخدم بالفعل');
            return;
        }
        
        const newUser = {
            id: systemData.users.length + 1,
            name: name,
            email: email,
            password: password,
            type: userType,
            department: department,
            hireDate: new Date().toISOString().split('T')[0]
        };
        
        systemData.users.push(newUser);
        saveToLocalStorage();
        
        alert('تم إنشاء الحساب بنجاح (محلياً)! يمكنك الآن تسجيل الدخول.');
        showPage('loginPage');
    }
}

// تسجيل الخروج
function logout() {
    systemData.currentUser = null;
    localStorage.removeItem('currentUser');
    showPage('loginPage');
}

// عرض صفحة المدير
function showManagerDashboard() {
    showPage('managerPage');
    showManagerSection('dashboard');
    updateManagerDashboard();
}

// عرض صفحة الموظف
function showEmployeeDashboard() {
    showPage('employeePage');
    showEmployeeSection('empDashboard');
    updateEmployeeDashboard();
}

// عرض صفحة معينة
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    const pageElement = document.getElementById(pageId);
    if (pageElement) {
        pageElement.classList.add('active');
    }
}

// عرض قسم معين في واجهة المدير
async function showManagerSection(sectionId) {
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    
    const sectionElement = document.getElementById(sectionId + 'Section');
    if (sectionElement) {
        sectionElement.classList.add('active');
    }
    
    // تحديث البيانات في القسم عند العرض
    if (sectionId === 'dashboard') {
        updateManagerDashboard();
    } else if (sectionId === 'employees') {
        await updateEmployeesTable();
    } else if (sectionId === 'tasks') {
        updateTaskForm();
    } else if (sectionId === 'jobDescriptions') {
        await updateJobDescriptionsSection();
    } else if (sectionId === 'reports') {
        updateReportsSection();
    } else if (sectionId === 'announcements') {
        await loadAnnouncements();
    } else if (sectionId === 'motivation') {
        await updateMotivationSection();
    } else if (sectionId === 'profile') {
        updateManagerProfile();
    }
}

// عرض قسم معين في واجهة الموظف
async function showEmployeeSection(sectionId) {
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    
    const sectionElement = document.getElementById(sectionId + 'Section');
    if (sectionElement) {
        sectionElement.classList.add('active');
    }
    
    // تحديث البيانات في القسم عند العرض
    if (sectionId === 'empDashboard') {
        updateEmployeeDashboard();
    } else if (sectionId === 'empTasks') {
        await loadEmployeeTasks();
    } else if (sectionId === 'empPerformance') {
        updateEmployeePerformance();
    } else if (sectionId === 'empJobDescription') {
        await updateEmployeeJobDescription();
    } else if (sectionId === 'empProfile') {
        updateEmployeeProfile();
    } else if (sectionId === 'empAnnouncements') {
        await loadEmployeeAnnouncements();
    } else if (sectionId === 'empMotivations') {
        await updateEmployeeMotivations();
    }
}

// تحديث لوحة تحكم المدير
async function updateManagerDashboard() {
    if (!systemData.currentUser) return;
    
    try {
        // جلب البيانات من Supabase
        const [{ data: employees, error: empError }, 
               { data: tasks, error: tasksError },
               { data: evaluations, error: evaluationsError }] = await Promise.all([
            supabaseClient.from('users').select('*').eq('type', 'employee'),
            supabaseClient.from('tasks').select('*'),
            supabaseClient.from('evaluations').select('*')
        ]);
        
        if (empError || tasksError || evaluationsError) {
            console.error('خطأ في جلب البيانات:', empError || tasksError || evaluationsError);
            // استخدام البيانات المحلية
            await loadAllDataFromSupabase();
        } else {
            // تحديث البيانات المحلية
            systemData.users = systemData.users.filter(u => u.type !== 'employee');
            systemData.users.push(...employees);
            systemData.tasks = tasks;
            systemData.evaluations = evaluations;
        }
        
        // حساب الإحصائيات باستخدام معادلات عالمية
        const totalEmployees = systemData.users.filter(u => u.type === 'employee').length;
        const totalTasks = systemData.tasks.length;
        const completedTasks = systemData.tasks.filter(t => t.status === 'completed').length;
        const pendingTasks = totalTasks - completedTasks;
        
        // حساب متوسط التقييم باستخدام معادلة مرجحة عالمية
        let weightedRatingSum = 0;
        let totalWeight = 0;
        
        systemData.evaluations.forEach(evaluation => {
            if (evaluation.overall_score) {
                const task = systemData.tasks.find(t => t.id === evaluation.task_id);
                const weight = task ? task.weight : 5; // وزن افتراضي 5
                weightedRatingSum += evaluation.overall_score * weight;
                totalWeight += weight;
            }
        });
        
        const avgRating = totalWeight > 0 ? Math.round(weightedRatingSum / totalWeight) : 0;
        
        // تحديث العرض
        document.getElementById('totalEmployees').textContent = totalEmployees;
        document.getElementById('completedTasks').textContent = completedTasks;
        document.getElementById('pendingTasks').textContent = pendingTasks;
        document.getElementById('avgRating').textContent = avgRating + '%';
        
        // تحديث اسم المدير
        document.getElementById('managerName').textContent = systemData.currentUser.name;
        
        // تحديث الرسوم البيانية
        updateDashboardCharts();
        
    } catch (error) {
        console.error('خطأ في تحديث لوحة المدير:', error);
        // استخدام البيانات المحلية
        const totalEmployees = systemData.users.filter(u => u.type === 'employee').length;
        const totalTasks = systemData.tasks.length;
        const completedTasks = systemData.tasks.filter(t => t.status === 'completed').length;
        const pendingTasks = totalTasks - completedTasks;
        
        document.getElementById('totalEmployees').textContent = totalEmployees;
        document.getElementById('completedTasks').textContent = completedTasks;
        document.getElementById('pendingTasks').textContent = pendingTasks;
    }
}

// تحديث الرسوم البيانية للوحة التحكم - الإصاح السليم
function updateDashboardCharts() {
    // الرسم البياني 1: توزيع التقييمات (3D Pie Chart)
    const ctx1 = document.getElementById('dashboardChart1')?.getContext('2d');
    if (ctx1) {
        // تدمير الرسم البياني القديم إذا كان موجوداً
        if (window.dashboardChart1 && window.dashboardChart1 instanceof Chart) {
            window.dashboardChart1.destroy();
            window.dashboardChart1 = null;
        }
        
        // تحليل توزيع التقييمات باستخدام معادلات عالمية
        const ratings = systemData.evaluations.map(e => e.overall_score || e.overallScore || 0);
        const ratingRanges = {
            'ممتاز (90-100)': ratings.filter(r => r >= 90).length,
            'جيد جداً (80-89)': ratings.filter(r => r >= 80 && r < 90).length,
            'جيد (70-79)': ratings.filter(r => r >= 70 && r < 80).length,
            'مقبول (60-69)': ratings.filter(r => r >= 60 && r < 70).length,
            'ضعيف (<60)': ratings.filter(r => r < 60).length
        };
        
        window.dashboardChart1 = new Chart(ctx1, {
            type: 'pie',
            data: {
                labels: Object.keys(ratingRanges),
                datasets: [{
                    data: Object.values(ratingRanges),
                    backgroundColor: [
                        'rgba(46, 204, 113, 0.8)',
                        'rgba(52, 152, 219, 0.8)',
                        'rgba(243, 156, 18, 0.8)',
                        'rgba(231, 76, 60, 0.8)',
                        'rgba(149, 165, 166, 0.8)'
                    ],
                    borderColor: [
                        'rgb(46, 204, 113)',
                        'rgb(52, 152, 219)',
                        'rgb(243, 156, 18)',
                        'rgb(231, 76, 60)',
                        'rgb(149, 165, 166)'
                    ],
                    borderWidth: 2,
                    hoverBorderWidth: 3,
                    hoverOffset: 15
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        rtl: true,
                        labels: {
                            font: {
                                size: 14
                            },
                            padding: 20
                        }
                    },
                    title: {
                        display: true,
                        text: 'توزيع التقييمات',
                        font: {
                            size: 18,
                            weight: 'bold'
                        },
                        padding: {
                            top: 10,
                            bottom: 30
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                                return `${label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                },
                animation: {
                    animateScale: true,
                    animateRotate: true,
                    duration: 2000,
                    easing: 'easeOutQuart'
                },
                layout: {
                    padding: {
                        top: 20,
                        bottom: 20
                    }
                }
            }
        });
    }
    
    // الرسم البياني 2: معدل إنجاز المهام (3D Bar Chart)
    const ctx2 = document.getElementById('dashboardChart2')?.getContext('2d');
    if (ctx2) {
        // تدمير الرسم البياني القديم إذا كان موجوداً
        if (window.dashboardChart2 && window.dashboardChart2 instanceof Chart) {
            window.dashboardChart2.destroy();
            window.dashboardChart2 = null;
        }
        
        // تحليل إنجاز المهام باستخدام معادلات عالمية
        const employees = systemData.users.filter(u => u.type === 'employee');
        const employeeNames = employees.map(e => e.name);
        const completionRates = employees.map(employee => {
            const employeeTasks = systemData.tasks.filter(t => 
                t.employee_id === employee.id || t.employeeId === employee.id
            );
            const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
            return employeeTasks.length > 0 ? Math.round((completedTasks / employeeTasks.length) * 100) : 0;
        });
        
        window.dashboardChart2 = new Chart(ctx2, {
            type: 'bar',
            data: {
                labels: employeeNames,
                datasets: [{
                    label: 'معدل الإنجاز %',
                    data: completionRates,
                    backgroundColor: 'rgba(52, 152, 219, 0.7)',
                    borderColor: 'rgb(52, 152, 219)',
                    borderWidth: 2,
                    hoverBackgroundColor: 'rgba(41, 128, 185, 0.9)',
                    hoverBorderColor: 'rgb(41, 128, 185)',
                    hoverBorderWidth: 3,
                    borderRadius: 8,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: {
                            display: true,
                            text: 'النسبة المئوية',
                            font: {
                                size: 14,
                                weight: 'bold'
                            }
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.1)',
                            drawBorder: false
                        },
                        ticks: {
                            font: {
                                size: 12
                            }
                        }
                    },
                    x: {
                        ticks: {
                            maxRotation: 45,
                            minRotation: 45,
                            font: {
                                size: 12
                            }
                        },
                        grid: {
                            display: false
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: true,
                        text: 'معدل إنجاز المهام',
                        font: {
                            size: 18,
                            weight: 'bold'
                        },
                        padding: {
                            top: 10,
                            bottom: 30
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.7)',
                        titleFont: {
                            size: 14
                        },
                        bodyFont: {
                            size: 13
                        },
                        padding: 12,
                        cornerRadius: 6
                    }
                },
                animation: {
                    duration: 1500,
                    easing: 'easeOutQuart'
                }
            }
        });
    }
}

// تحديث جدول الموظفين
async function updateEmployeesTable() {
    const tbody = document.getElementById('employeesTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    try {
        // جلب الموظفين من Supabase
        const { data: employees, error } = await supabaseClient
            .from('users')
            .select('*')
            .eq('type', 'employee');
        
        if (error) {
            console.error('خطأ في جلب الموظفين:', error);
            // استخدام البيانات المحلية
            employees = systemData.users.filter(u => u.type === 'employee');
        } else {
            // تحديث البيانات المحلية
            systemData.users = systemData.users.filter(u => u.type !== 'employee');
            systemData.users.push(...employees);
        }
        
        if (!employees || employees.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="no-data">لا توجد بيانات</td></tr>';
            return;
        }
        
        // جلب المهام والتقييمات
        const { data: tasks, error: tasksError } = await supabaseClient
            .from('tasks')
            .select('*');
        
        const { data: evaluations, error: evaluationsError } = await supabaseClient
            .from('evaluations')
            .select('*');
        
        if (!tasksError) systemData.tasks = tasks || [];
        if (!evaluationsError) systemData.evaluations = evaluations || [];
        
        employees.forEach(employee => {
            // حساب مهام الموظف باستخدام معادلات عالمية
            const employeeTasks = systemData.tasks.filter(t => t.employee_id === employee.id);
            const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
            
            // حساب التقييم الحالي باستخدام معادلة مرجحة عالمية
            const currentRating = calculateEmployeeWeightedEvaluation(employee.id);
            
            // إنشاء صف الموظف
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${employee.name}</td>
                <td>${employee.email}</td>
                <td>${getDepartmentName(employee.department)}</td>
                <td>${completedTasks} / ${employeeTasks.length}</td>
                <td>
                    <div class="rating-display">
                        <span class="rating-value">${currentRating}%</span>
                        <div class="rating-bar">
                            <div class="rating-fill" style="width: ${currentRating}%"></div>
                        </div>
                    </div>
                </td>
                <td>
                    <button class="btn-small btn-primary" onclick="viewEmployeeTasks(${employee.id})">
                        <i class="fas fa-tasks"></i> المهام
                    </button>
                    <button class="btn-small btn-success" onclick="viewJobDescription(${employee.id})">
                        <i class="fas fa-file-alt"></i> الوصف
                    </button>
                    <button class="btn-small btn-info" onclick="viewTaskCommentsWithDetails(${employee.id})">
                        <i class="fas fa-comments"></i> التعليقات
                    </button>
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
        // تحديث قائمة الموظفين في نماذج أخرى
        updateEmployeeSelectLists();
        
    } catch (error) {
        console.error('خطأ في تحديث جدول الموظفين:', error);
        tbody.innerHTML = '<tr><td colspan="7" class="error">خطأ في تحميل البيانات</td></tr>';
    }
}

// تحديث نموذج إضافة المهام
function updateTaskForm() {
    updateEmployeeSelectLists();
    
    // تعيين تاريخ افتراضي للموعد النهائي (أسبوع من الآن)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const deadlineInput = document.getElementById('taskDeadline');
    if (deadlineInput) {
        deadlineInput.valueAsDate = nextWeek;
        deadlineInput.value = nextWeek.toISOString().split('T')[0];
    }
    
    // تحديث المهام الحديثة
    updateRecentTasks();
    
    // تحديث معاينة التقييم
    updateTaskEvaluationPreview();
}

// تحديث معاينة التقييم للمهمة
function updateTaskEvaluationPreview() {
    let totalScore = 0;
    
    // حساب التقييم بناءً على المعايير العالمية
    const criteriaValues = {
        discipline: parseInt(document.getElementById('taskDiscipline')?.value || 50) * evaluationCriteria.discipline.weight,
        quality: parseInt(document.getElementById('taskQuality')?.value || 50) * evaluationCriteria.quality.weight,
        achievement: parseInt(document.getElementById('taskAchievement')?.value || 50) * evaluationCriteria.achievement.weight,
        efficiency: parseInt(document.getElementById('taskEfficiency')?.value || 50) * evaluationCriteria.efficiency.weight,
        teamwork: parseInt(document.getElementById('taskTeamwork')?.value || 50) * evaluationCriteria.teamwork.weight,
        integrity: parseInt(document.getElementById('taskIntegrity')?.value || 50) * evaluationCriteria.integrity.weight
    };
    
    for (const key in criteriaValues) {
        totalScore += criteriaValues[key];
    }
    
    const roundedScore = Math.round(totalScore);
    const previewScoreElement = document.getElementById('previewScore');
    const previewFillElement = document.getElementById('previewFill');
    
    if (previewScoreElement) {
        previewScoreElement.textContent = roundedScore + '%';
    }
    
    if (previewFillElement) {
        previewFillElement.style.width = roundedScore + '%';
    }
}

// تحديث قوائم اختيار الموظفين
function updateEmployeeSelectLists() {
    const employeeSelect = document.getElementById('taskEmployee');
    const reportEmployeeSelect = document.getElementById('reportEmployee');
    const jobDescEmployeeSelect = document.getElementById('jobDescEmployee');
    
    if (!employeeSelect || !reportEmployeeSelect || !jobDescEmployeeSelect) return;
    
    // تنظيف القوائم
    employeeSelect.innerHTML = '<option value="">اختر الموظف</option>';
    reportEmployeeSelect.innerHTML = '<option value="all">جميع الموظفين</option>';
    jobDescEmployeeSelect.innerHTML = '<option value="">اختر الموظف</option>';
    
    // الحصول على قائمة الموظفين فقط
    const employees = systemData.users.filter(u => u.type === 'employee');
    
    // إضافة الموظفين للقوائم
    employees.forEach(employee => {
        const option1 = document.createElement('option');
        option1.value = employee.id;
        option1.textContent = employee.name + ' - ' + getDepartmentName(employee.department);
        employeeSelect.appendChild(option1);
        
        const option2 = document.createElement('option');
        option2.value = employee.id;
        option2.textContent = employee.name;
        reportEmployeeSelect.appendChild(option2);
        
        const option3 = document.createElement('option');
        option3.value = employee.id;
        option3.textContent = employee.name + ' - ' + getDepartmentName(employee.department);
        jobDescEmployeeSelect.appendChild(option3);
    });
}

// إضافة مهمة جديدة
async function addTask() {
    const employeeSelect = document.getElementById('taskEmployee');
    if (!employeeSelect) return;
    
    const employeeId = parseInt(employeeSelect.value);
    const title = document.getElementById('taskTitle').value;
    const description = document.getElementById('taskDescription').value;
    const deadline = document.getElementById('taskDeadline').value;
    const priority = document.getElementById('taskPriority').value;
    const weight = parseInt(document.getElementById('taskWeight').value);
    
    // جمع معايير التقييم
    const criteriaValues = {
        discipline: parseInt(document.getElementById('taskDiscipline').value),
        quality: parseInt(document.getElementById('taskQuality').value),
        achievement: parseInt(document.getElementById('taskAchievement').value),
        efficiency: parseInt(document.getElementById('taskEfficiency').value),
        teamwork: parseInt(document.getElementById('taskTeamwork').value),
        integrity: parseInt(document.getElementById('taskIntegrity').value)
    };
    
    // التحقق من البيانات
    if (!employeeId || !title || !description || !deadline) {
        alert('يرجى ملء جميع الحقول الإلزامية');
        return;
    }
    
    try {
        // إنشاء المهمة الجديدة
        const newTask = {
            employee_id: employeeId,
            title: title,
            description: description,
            deadline: deadline,
            priority: priority,
            weight: weight,
            status: 'pending',
            completion_date: null,
            created_date: new Date().toISOString().split('T')[0],
            criteria_values: criteriaValues
        };
        
        // إدراج المهمة في Supabase
        const { data: insertedTask, error } = await supabaseClient
            .from('tasks')
            .insert([newTask])
            .select();
        
        if (error) {
            console.error('خطأ في إضافة المهمة:', error);
            alert('خطأ في إضافة المهمة. حاول مرة أخرى.');
            return;
        }
        
        // تحديث البيانات المحلية
        if (insertedTask && insertedTask.length > 0) {
            const taskWithId = insertedTask[0];
            systemData.tasks.push(taskWithId);
            saveToLocalStorage();
            
            // إرسال إشعار للموظف
            const employee = systemData.users.find(u => u.id === employeeId);
            if (employee) {
                await sendNotification({
                    userId: employeeId,
                    title: 'مهمة جديدة',
                    message: `تم إضافة مهمة جديدة لك: ${title}`,
                    type: 'task',
                    link: 'empTasks',
                    read: false
                });
            }
        }
        
        // تنظيف النموذج
        document.getElementById('taskTitle').value = '';
        document.getElementById('taskDescription').value = '';
        
        // إعادة تعيين المعايير
        document.getElementById('taskDiscipline').value = 50;
        document.getElementById('taskQuality').value = 50;
        document.getElementById('taskAchievement').value = 50;
        document.getElementById('taskEfficiency').value = 50;
        document.getElementById('taskTeamwork').value = 50;
        document.getElementById('taskIntegrity').value = 50;
        
        // تحديث القيم المعروضة
        ['discipline', 'quality', 'achievement', 'efficiency', 'teamwork', 'integrity'].forEach(criterion => {
            const valueElement = document.getElementById(criterion + 'Value');
            if (valueElement) {
                valueElement.textContent = '50%';
            }
        });
        
        // إشعار النجاح
        alert('تم إضافة المهمة بنجاح! سيتم حساب التقييم تلقائياً عند إنجازها.');
        
        // تحديث عرض المهام الحديثة
        updateRecentTasks();
        updateTaskEvaluationPreview();
        
    } catch (error) {
        console.error('خطأ في إضافة المهمة:', error);
        alert('خطأ في الاتصال بالخادم. تم حفظ المهمة محلياً.');
        
        // الحفظ محلياً
        const newTask = {
            id: systemData.tasks.length + 1,
            employee_id: employeeId,
            title: title,
            description: description,
            deadline: deadline,
            priority: priority,
            weight: weight,
            status: 'pending',
            completion_date: null,
            created_date: new Date().toISOString().split('T')[0],
            criteria_values: criteriaValues
        };
        
        systemData.tasks.push(newTask);
        saveToLocalStorage();
        
        // إرسال إشعار محلي
        const employee = systemData.users.find(u => u.id === employeeId);
        if (employee) {
            addLocalNotification({
                userId: employeeId,
                title: 'مهمة جديدة',
                message: `تم إضافة مهمة جديدة لك: ${title}`,
                type: 'task',
                read: false
            });
        }
        
        alert('تم إضافة المهمة محلياً!');
    }
}

// تحديث عرض المهام الحديثة
async function updateRecentTasks() {
    const recentTasksContainer = document.getElementById('recentTasks');
    if (!recentTasksContainer) return;
    
    recentTasksContainer.innerHTML = '';
    
    try {
        // جلب أحدث المهام من Supabase
        const { data: tasks, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .order('created_date', { ascending: false })
            .limit(5);
        
        if (error) {
            console.error('خطأ في جلب المهام:', error);
            tasks = systemData.tasks;
        }
        
        if (!tasks || tasks.length === 0) {
            recentTasksContainer.innerHTML = '<p class="no-data">لا توجد مهام مضافة حديثاً</p>';
            return;
        }
        
        tasks.forEach(task => {
            const employee = systemData.users.find(u => u.id === task.employee_id);
            
            const taskElement = document.createElement('div');
            taskElement.className = 'task-item';
            taskElement.innerHTML = `
                <div class="task-header">
                    <div class="task-title">${task.title}</div>
                    <div class="task-priority priority-${task.priority}">${getPriorityName(task.priority)}</div>
                </div>
                <div class="task-body">
                    <p>${task.description}</p>
                    <div class="task-meta">
                        <span><i class="fas fa-user"></i> ${employee ? employee.name : 'غير معروف'}</span>
                        <span><i class="fas fa-calendar-alt"></i> ${task.deadline}</span>
                        <span><i class="fas fa-weight-hanging"></i> الوزن: ${task.weight}/10</span>
                    </div>
                </div>
            `;
            
            recentTasksContainer.appendChild(taskElement);
        });
        
    } catch (error) {
        console.error('خطأ في تحديث المهام الحديثة:', error);
        recentTasksContainer.innerHTML = '<p class="error">خطأ في تحميل البيانات</p>';
    }
}

// تحديث قسم الأوصاف الوظيفية
async function updateJobDescriptionsSection() {
    updateEmployeeSelectLists();
    await loadJobDescriptionsList();
}

// تحميل قائمة الأوصاف الوظيفية
async function loadJobDescriptionsList() {
    const listContainer = document.getElementById('jobDescriptionsList');
    if (!listContainer) return;
    
    listContainer.innerHTML = '';
    
    try {
        // جلب الأوصاف الوظيفية من Supabase
        const { data: jobDescriptions, error } = await supabaseClient
            .from('job_descriptions')
            .select('*');
        
        if (error) {
            console.error('خطأ في جلب الأوصاف الوظيفية:', error);
            jobDescriptions = systemData.jobDescriptions;
        } else {
            systemData.jobDescriptions = jobDescriptions || [];
        }
        
        if (!jobDescriptions || jobDescriptions.length === 0) {
            listContainer.innerHTML = '<p class="no-data">لا توجد أوصاف وظيفية محفوظة</p>';
            return;
        }
        
        jobDescriptions.forEach(jobDesc => {
            const employee = systemData.users.find(u => u.id === jobDesc.employee_id);
            
            const descElement = document.createElement('div');
            descElement.className = 'job-desc-item';
            descElement.innerHTML = `
                <h4>${jobDesc.job_title}</h4>
                <p><strong>الموظف:</strong> ${employee ? employee.name : 'غير معروف'}</p>
                <p><strong>الوصف:</strong> ${jobDesc.description}</p>
                <div class="job-desc-meta">
                    <span><i class="fas fa-user"></i> ${employee ? employee.name : 'غير معروف'}</span>
                    <span><i class="fas fa-calendar-alt"></i> آخر تحديث: ${jobDesc.last_updated}</span>
                    <button class="btn-small btn-primary" onclick="editJobDescription(${jobDesc.id})">
                        <i class="fas fa-edit"></i> تعديل
                    </button>
                </div>
            `;
            
            listContainer.appendChild(descElement);
        });
        
    } catch (error) {
        console.error('خطأ في تحميل الأوصاف الوظيفية:', error);
        listContainer.innerHTML = '<p class="error">خطأ في تحميل البيانات</p>';
    }
}

// تحميل الوصف الوظيفي لموظف محدد
async function loadJobDescriptionForEmployee(employeeId) {
    try {
        // جلب الوصف الوظيفي من Supabase
        const { data: jobDesc, error } = await supabaseClient
            .from('job_descriptions')
            .select('*')
            .eq('employee_id', employeeId)
            .single();
        
        if (error && error.code !== 'PGRST116') { // PGRST116 يعني لا توجد بيانات، ليس خطأ حقيقي
            console.error('خطأ في جلب الوصف الوظيفي:', error);
        }
        
        if (jobDesc) {
            document.getElementById('jobTitle').value = jobDesc.job_title || '';
            document.getElementById('jobDescription').value = jobDesc.description || '';
            document.getElementById('jobResponsibilities').value = jobDesc.responsibilities || '';
            document.getElementById('jobRequirements').value = jobDesc.requirements || '';
        } else {
            // تنظيف النموذج إذا لم يكن هناك وصف وظيفي
            document.getElementById('jobTitle').value = '';
            document.getElementById('jobDescription').value = '';
            document.getElementById('jobResponsibilities').value = '';
            document.getElementById('jobRequirements').value = '';
        }
    } catch (error) {
        console.error('خطأ في تحميل الوصف الوظيفي:', error);
        // البحث في البيانات المحلية
        const jobDesc = systemData.jobDescriptions.find(j => j.employee_id === employeeId);
        
        if (jobDesc) {
            document.getElementById('jobTitle').value = jobDesc.job_title || jobDesc.jobTitle;
            document.getElementById('jobDescription').value = jobDesc.description || '';
            document.getElementById('jobResponsibilities').value = jobDesc.responsibilities || '';
            document.getElementById('jobRequirements').value = jobDesc.requirements || '';
        } else {
            document.getElementById('jobTitle').value = '';
            document.getElementById('jobDescription').value = '';
            document.getElementById('jobResponsibilities').value = '';
            document.getElementById('jobRequirements').value = '';
        }
    }
}

// حفظ الوصف الوظيفي
async function saveJobDescription() {
    const employeeId = parseInt(document.getElementById('jobDescEmployee').value);
    const jobTitle = document.getElementById('jobTitle').value;
    const description = document.getElementById('jobDescription').value;
    const responsibilities = document.getElementById('jobResponsibilities').value;
    const requirements = document.getElementById('jobRequirements').value;
    
    if (!employeeId || !jobTitle || !description) {
        alert('يرجى ملء الحقول الإلزامية (الموظف، المسمى الوظيفي، الوصف)');
        return;
    }
    
    try {
        // التحقق مما إذا كان هناك وصف وظيفي موجود بالفعل
        const { data: existingJobDesc, error: checkError } = await supabaseClient
            .from('job_descriptions')
            .select('id')
            .eq('employee_id', employeeId);
        
        if (checkError) {
            console.error('خطأ في التحقق من الوصف الوظيفي:', checkError);
            alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            return;
        }
        
        if (existingJobDesc && existingJobDesc.length > 0) {
            alert('هناك وصف وظيفي موجود بالفعل لهذا الموظف. استخدم زر التحديث بدلاً من ذلك.');
            return;
        }
        
        // إنشاء وصف وظيفي جديد
        const newJobDesc = {
            employee_id: employeeId,
            job_title: jobTitle,
            description: description,
            responsibilities: responsibilities,
            requirements: requirements,
            last_updated: new Date().toISOString().split('T')[0]
        };
        
        // إدراج الوصف الوظيفي في Supabase
        const { data: insertedJobDesc, error } = await supabaseClient
            .from('job_descriptions')
            .insert([newJobDesc])
            .select();
        
        if (error) {
            console.error('خطأ في حفظ الوصف الوظيفي:', error);
            alert('خطأ في حفظ الوصف الوظيفي. حاول مرة أخرى.');
            return;
        }
        
        // تحديث البيانات المحلية
        if (insertedJobDesc && insertedJobDesc.length > 0) {
            systemData.jobDescriptions.push(insertedJobDesc[0]);
            saveToLocalStorage();
        }
        
        alert('تم حفظ الوصف الوظيفي بنجاح!');
        await loadJobDescriptionsList();
        
    } catch (error) {
        console.error('خطأ في حفظ الوصف الوظيفي:', error);
        alert('خطأ في الاتصال بالخادم. تم الحفظ محلياً.');
        
        // الحفظ محلياً
        const newJobDesc = {
            id: systemData.jobDescriptions.length + 1,
            employee_id: employeeId,
            job_title: jobTitle,
            description: description,
            responsibilities: responsibilities,
            requirements: requirements,
            last_updated: new Date().toISOString().split('T')[0]
        };
        
        systemData.jobDescriptions.push(newJobDesc);
        saveToLocalStorage();
        
        alert('تم حفظ الوصف الوظيفي محلياً!');
    }
}

// تحديث الوصف الوظيفي
async function updateJobDescription() {
    const employeeId = parseInt(document.getElementById('jobDescEmployee').value);
    const jobTitle = document.getElementById('jobTitle').value;
    const description = document.getElementById('jobDescription').value;
    const responsibilities = document.getElementById('jobResponsibilities').value;
    const requirements = document.getElementById('jobRequirements').value;
    
    if (!employeeId || !jobTitle || !description) {
        alert('يرجى ملء الحقول الإلزامية (الموظف، المسمى الوظيفي، الوصف)');
        return;
    }
    
    try {
        // البحث عن الوصف الوظيفي الحالي
        const { data: existingJobDesc, error: fetchError } = await supabaseClient
            .from('job_descriptions')
            .select('*')
            .eq('employee_id', employeeId);
        
        if (fetchError) {
            console.error('خطأ في جلب الوصف الوظيفي:', fetchError);
            alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            return;
        }
        
        if (existingJobDesc && existingJobDesc.length > 0) {
            // تحديث الوصف الوظيفي الموجود
            const { error: updateError } = await supabaseClient
                .from('job_descriptions')
                .update({
                    job_title: jobTitle,
                    description: description,
                    responsibilities: responsibilities,
                    requirements: requirements,
                    last_updated: new Date().toISOString().split('T')[0]
                })
                .eq('id', existingJobDesc[0].id);
            
            if (updateError) {
                console.error('خطأ في تحديث الوصف الوظيفي:', updateError);
                alert('خطأ في تحديث الوصف الوظيفي. حاول مرة أخرى.');
                return;
            }
            
            // تحديث البيانات المحلية
            const index = systemData.jobDescriptions.findIndex(j => j.employee_id === employeeId);
            if (index !== -1) {
                systemData.jobDescriptions[index] = {
                    ...systemData.jobDescriptions[index],
                    job_title: jobTitle,
                    description: description,
                    responsibilities: responsibilities,
                    requirements: requirements,
                    last_updated: new Date().toISOString().split('T')[0]
                };
                saveToLocalStorage();
            }
            
            alert('تم تحديث الوصف الوظيفي بنجاح!');
            await loadJobDescriptionsList();
        } else {
            alert('لا يوجد وصف وظيفي لهذا الموظف. استخدم زر الحفظ بدلاً من ذلك.');
        }
        
    } catch (error) {
        console.error('خطأ في تحديث الوصف الوظيفي:', error);
        alert('خطأ في الاتصال بالخادم. تم التحديث محلياً.');
        
        // التحديث محلياً
        const index = systemData.jobDescriptions.findIndex(j => j.employee_id === employeeId);
        if (index >= 0) {
            systemData.jobDescriptions[index] = {
                ...systemData.jobDescriptions[index],
                job_title: jobTitle,
                description: description,
                responsibilities: responsibilities,
                requirements: requirements,
                last_updated: new Date().toISOString().split('T')[0]
            };
            
            saveToLocalStorage();
            alert('تم تحديث الوصف الوظيفي محلياً!');
            loadJobDescriptionsList();
        } else {
            alert('لا يوجد وصف وظيفي لهذا الموظف. استخدم زر الحفظ بدلاً من ذلك.');
        }
    }
}

// تحرير الوصف الوظيفي
function editJobDescription(jobDescId) {
    const jobDesc = systemData.jobDescriptions.find(j => j.id === jobDescId);
    
    if (!jobDesc) return;
    
    document.getElementById('jobDescEmployee').value = jobDesc.employee_id;
    document.getElementById('jobTitle').value = jobDesc.job_title;
    document.getElementById('jobDescription').value = jobDesc.description || '';
    document.getElementById('jobResponsibilities').value = jobDesc.responsibilities || '';
    document.getElementById('jobRequirements').value = jobDesc.requirements || '';
    
    // تمرير إلى قسم الأوصاف الوظيفية
    showManagerSection('jobDescriptions');
}

// عرض الوصف الوظيفي لموظف
async function viewJobDescription(employeeId) {
    try {
        // جلب الوصف الوظيفي من Supabase
        const { data: jobDesc, error } = await supabaseClient
            .from('job_descriptions')
            .select('*')
            .eq('employee_id', employeeId)
            .single();
        
        const employee = systemData.users.find(u => u.id === employeeId);
        
        if (error || !jobDesc) {
            alert('لا يوجد وصف وظيفي لهذا الموظف بعد.');
            return;
        }
        
        const modalContent = document.getElementById('taskDetailsContent');
        if (!modalContent) return;
        
        modalContent.innerHTML = `
            <div class="job-description-details">
                <h3>الوصف الوظيفي للموظف: ${employee ? employee.name : 'غير معروف'}</h3>
                <div class="job-section">
                    <h4><i class="fas fa-briefcase"></i> المسمى الوظيفي</h4>
                    <p>${jobDesc.job_title}</p>
                </div>
                <div class="job-section">
                    <h4><i class="fas fa-align-left"></i> الوصف الوظيفي</h4>
                    <p>${jobDesc.description}</p>
                </div>
                ${jobDesc.responsibilities ? `
                <div class="job-section">
                    <h4><i class="fas fa-tasks"></i> المسؤوليات الرئيسية</h4>
                    <p>${jobDesc.responsibilities}</p>
                </div>` : ''}
                ${jobDesc.requirements ? `
                <div class="job-section">
                    <h4><i class="fas fa-graduation-cap"></i> المتطلبات والمؤهلات</h4>
                    <p>${jobDesc.requirements}</p>
                </div>` : ''}
                <div class="job-section">
                    <h4><i class="fas fa-calendar-alt"></i> معلومات التحديث</h4>
                    <p>آخر تحديث: ${jobDesc.last_updated}</p>
                </div>
            </div>
        `;
        
        document.getElementById('taskDetailsModal').style.display = 'block';
        
    } catch (error) {
        console.error('خطأ في عرض الوصف الوظيفي:', error);
        alert('خطأ في عرض الوصف الوظيفي.');
    }
}

// عرض تعليقات الموظف على المهام مع تفاصيل كاملة
async function viewTaskCommentsWithDetails(employeeId) {
    try {
        // جلب المهام المكتملة والتقييمات للموظف من Supabase
        const { data: tasks, error: tasksError } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('employee_id', employeeId)
            .eq('status', 'completed');
        
        if (tasksError) {
            console.error('خطأ في جلب المهام:', tasksError);
            tasks = systemData.tasks.filter(t => t.employee_id === employeeId && t.status === 'completed');
        }
        
        // جلب التقييمات المرتبطة بهذه المهام
        const taskIds = tasks.map(t => t.id);
        const { data: evaluations, error: evalError } = await supabaseClient
            .from('evaluations')
            .select('*')
            .in('task_id', taskIds);
        
        if (evalError) {
            console.error('خطأ في جلب التقييمات:', evalError);
            evaluations = [];
        }
        
        const employee = systemData.users.find(u => u.id === employeeId);
        const modalContent = document.getElementById('taskDetailsContent');
        if (!modalContent) return;
        
        let commentsHTML = '';
        
        if (tasks.length === 0) {
            commentsHTML = '<p class="no-data">لا توجد مهام مكتملة لهذا الموظف</p>';
        } else {
            commentsHTML = `
                <div class="comments-header">
                    <h3>تعليقات وتقييمات الموظف: ${employee ? employee.name : 'غير معروف'}</h3>
                    <p class="comments-count">عدد المهام المكتملة: ${tasks.length}</p>
                </div>
            `;
            
            tasks.forEach(task => {
                const evaluation = evaluations?.find(e => e.task_id === task.id);
                const comments = evaluation?.comments || task.completion_comments || {};
                const criteria = evaluation?.criteria || task.criteria_values || {};
                
                // حساب التقييم الشامل
                const overallScore = evaluation?.overall_score || calculateOverallEvaluation(criteria) || 0;
                
                commentsHTML += `
                    <div class="task-comments-item">
                        <div class="task-comments-header">
                            <h4><i class="fas fa-tasks"></i> ${task.title}</h4>
                            <span class="task-comments-date">تاريخ الإكمال: ${task.completion_date}</span>
                            <span class="task-rating">التقييم الشامل: ${overallScore}%</span>
                        </div>
                        
                        <div class="task-comments-body">
                            <div class="comments-section">
                                <h5>تفاصيل التقييم:</h5>
                                <div class="criteria-details">
                                    <div class="criteria-row">
                                        <span>الانضباط: ${criteria.discipline || 0}%</span>
                                        <span>جودة العمل: ${criteria.quality || 0}%</span>
                                    </div>
                                    <div class="criteria-row">
                                        <span>معدل الإنجاز: ${criteria.achievement || 0}%</span>
                                        <span>كفاءة الوقت: ${criteria.efficiency || 0}%</span>
                                    </div>
                                    <div class="criteria-row">
                                        <span>العمل مع الفريق: ${criteria.teamwork || 0}%</span>
                                        <span>الأمانة المهنية: ${criteria.integrity || 0}%</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="comments-section">
                                <h5>تفاصيل الإجابات:</h5>
                                ${comments.helpComment || comments.help ? `
                                <div class="comment-item">
                                    <strong>المساعدة في المهمة:</strong> ${comments.helpComment || comments.help}
                                    ${comments.accuracy ? `<span class="comment-value">(الدقة: ${comments.accuracy}%)</span>` : ''}
                                </div>` : ''}
                                
                                ${comments.difficultyComment || comments.difficulty ? `
                                <div class="comment-item">
                                    <strong>الصعوبات التي واجهها:</strong> ${comments.difficultyComment || comments.difficulty}
                                    ${comments.timing ? `<span class="comment-value">(الالتزام بالوقت: ${comments.timing}%)</span>` : ''}
                                </div>` : ''}
                                
                                ${comments.satisfaction ? `
                                <div class="comment-item">
                                    <strong>الرضا عن الجودة:</strong> ${comments.satisfaction}%
                                </div>` : ''}
                                
                                ${comments.additional ? `
                                <div class="comment-item">
                                    <strong>ملاحظات إضافية:</strong> ${comments.additional}
                                </div>` : ''}
                                
                                ${!comments.helpComment && !comments.difficultyComment && !comments.additional && !comments.accuracy && !comments.timing && !comments.satisfaction ? 
                                    '<p class="no-comments">لا توجد تعليقات على هذه المهمة</p>' : ''
                                }
                            </div>
                        </div>
                    </div>
                    <hr class="comments-divider">
                `;
            });
        }
        
        modalContent.innerHTML = `
            <div class="task-comments-container">
                ${commentsHTML}
            </div>
        `;
        
        document.getElementById('taskDetailsModal').style.display = 'block';
        
    } catch (error) {
        console.error('خطأ في عرض تعليقات الموظف:', error);
        alert('خطأ في عرض التعليقات.');
    }
}

// تحديث قسم التقارير
function updateReportsSection() {
    updateReportPeriods();
    updateEmployeeSelectLists();
}

// تحديث فترات التقرير
function updateReportPeriods() {
    const reportType = document.getElementById('reportType').value;
    const reportPeriodSelect = document.getElementById('reportPeriod');
    
    if (!reportPeriodSelect) return;
    
    reportPeriodSelect.innerHTML = '';
    
    let periods = [];
    
    if (reportType === 'monthly') {
        // آخر 12 شهراً
        for (let i = 0; i < 12; i++) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const year = date.getFullYear();
            const month = date.getMonth() + 1;
            const monthStr = month < 10 ? '0' + month : month;
            periods.push({ value: `${year}-${monthStr}`, label: `${getMonthName(month)} ${year}` });
        }
    } else if (reportType === 'quarterly') {
        // آخر 8 أرباع
        for (let i = 0; i < 8; i++) {
            const date = new Date();
            date.setMonth(date.getMonth() - (i * 3));
            const year = date.getFullYear();
            const quarter = Math.floor(date.getMonth() / 3) + 1;
            periods.push({ value: `${year}-Q${quarter}`, label: `الربع ${quarter} ${year}` });
        }
    } else if (reportType === 'yearly') {
        // آخر 5 سنوات
        const currentYear = new Date().getFullYear();
        for (let i = 0; i < 5; i++) {
            const year = currentYear - i;
            periods.push({ value: `${year}`, label: `سنة ${year}` });
        }
    }
    
    // إضافة الفترات للقائمة
    periods.forEach(period => {
        const option = document.createElement('option');
        option.value = period.value;
        option.textContent = period.label;
        reportPeriodSelect.appendChild(option);
    });
}

// إنشاء التقرير
async function generateReport() {
    const reportType = document.getElementById('reportType').value;
    const employeeId = document.getElementById('reportEmployee').value;
    const period = document.getElementById('reportPeriod').value;
    
    if (!reportType || !period) {
        alert('يرجى اختيار نوع التقرير والفترة');
        return;
    }
    
    try {
        // جلب البيانات من Supabase
        let employees = [];
        let evaluations = [];
        let tasks = [];
        
        if (employeeId === 'all') {
            // جلب جميع الموظفين
            const { data: allEmployees, error: empError } = await supabaseClient
                .from('users')
                .select('*')
                .eq('type', 'employee');
            
            if (empError) throw empError;
            employees = allEmployees;
        } else {
            // جلب موظف محدد
            const { data: singleEmployee, error: empError } = await supabaseClient
                .from('users')
                .select('*')
                .eq('id', employeeId)
                .eq('type', 'employee');
            
            if (empError) throw empError;
            employees = singleEmployee;
        }
        
        // جلب التقييمات
        const { data: allEvaluations, error: evaluationsError } = await supabaseClient
            .from('evaluations')
            .select('*');
        
        if (!evaluationsError) evaluations = allEvaluations;
        
        // جلب المهام
        const { data: allTasks, error: tasksError } = await supabaseClient
            .from('tasks')
            .select('*');
        
        if (!tasksError) tasks = allTasks;
        
        // تجهيز البيانات للتقرير
        let reportData = {
            type: reportType,
            period: period,
            employeeId: employeeId,
            employees: employees,
            evaluations: [],
            tasks: []
        };
        
        // تصفية التقييمات حسب الفترة والموظف
        evaluations.forEach(evaluation => {
            const evalDate = new Date(evaluation.date);
            let include = false;
            
            if (reportType === 'monthly') {
                const [year, month] = period.split('-');
                const evalYear = evalDate.getFullYear();
                const evalMonth = evalDate.getMonth() + 1;
                const evalMonthStr = evalMonth < 10 ? '0' + evalMonth : evalMonth.toString();
                include = (evalYear == year && evalMonthStr == month);
            } else if (reportType === 'quarterly') {
                const [year, quarter] = period.split('-Q');
                const evalYear = evalDate.getFullYear();
                const evalQuarter = Math.floor(evalDate.getMonth() / 3) + 1;
                include = (evalYear == year && evalQuarter == quarter);
            } else if (reportType === 'yearly') {
                const evalYear = evalDate.getFullYear();
                include = (evalYear == period);
            }
            
            if (include && (employeeId === 'all' || evaluation.employee_id == employeeId)) {
                reportData.evaluations.push(evaluation);
            }
        });
        
        // تصفية المهام حسب الفترة والموظف
        tasks.forEach(task => {
            const taskDate = task.completion_date ? new Date(task.completion_date) : new Date(task.created_date);
            let include = false;
            
            if (reportType === 'monthly') {
                const [year, month] = period.split('-');
                const taskYear = taskDate.getFullYear();
                const taskMonth = taskDate.getMonth() + 1;
                const taskMonthStr = taskMonth < 10 ? '0' + taskMonth : taskMonth.toString();
                include = (taskYear == year && taskMonthStr == month);
            } else if (reportType === 'quarterly') {
                const [year, quarter] = period.split('-Q');
                const taskYear = taskDate.getFullYear();
                const taskQuarter = Math.floor(taskDate.getMonth() / 3) + 1;
                include = (taskYear == year && taskQuarter == quarter);
            } else if (reportType === 'yearly') {
                const taskYear = taskDate.getFullYear();
                include = (taskYear == period);
            }
            
            if (include && (employeeId === 'all' || task.employee_id == employeeId)) {
                reportData.tasks.push(task);
            }
        });
        
        // عرض التقرير
        displayReport(reportData);
        createReportCharts(reportData);
        
    } catch (error) {
        console.error('خطأ في إنشاء التقرير:', error);
        alert('خطأ في إنشاء التقرير. حاول مرة أخرى.');
        
        // استخدام البيانات المحلية كبديل
        generateReportFromLocalData(reportType, employeeId, period);
    }
}

// إنشاء التقرير من البيانات المحلية
function generateReportFromLocalData(reportType, employeeId, period) {
    // تجهيز البيانات للتقرير
    let reportData = {
        type: reportType,
        period: period,
        employeeId: employeeId,
        employees: employeeId === 'all' ? systemData.users.filter(u => u.type === 'employee') : systemData.users.filter(u => u.id == employeeId),
        evaluations: [],
        tasks: []
    };
    
    // تصفية التقييمات حسب الفترة والموظف
    systemData.evaluations.forEach(evaluation => {
        const evalDate = new Date(evaluation.date);
        let include = false;
        
        if (reportType === 'monthly') {
            const [year, month] = period.split('-');
            const evalYear = evalDate.getFullYear();
            const evalMonth = evalDate.getMonth() + 1;
            const evalMonthStr = evalMonth < 10 ? '0' + evalMonth : evalMonth.toString();
            include = (evalYear == year && evalMonthStr == month);
        } else if (reportType === 'quarterly') {
            const [year, quarter] = period.split('-Q');
            const evalYear = evalDate.getFullYear();
            const evalQuarter = Math.floor(evalDate.getMonth() / 3) + 1;
            include = (evalYear == year && evalQuarter == quarter);
        } else if (reportType === 'yearly') {
            const evalYear = evalDate.getFullYear();
            include = (evalYear == period);
        }
        
        if (include && (employeeId === 'all' || evaluation.employee_id == employeeId)) {
            reportData.evaluations.push(evaluation);
        }
    });
    
    // تصفية المهام حسب الفترة والموظف
    systemData.tasks.forEach(task => {
        const taskDate = task.completion_date ? new Date(task.completion_date) : new Date(task.created_date);
        let include = false;
        
        if (reportType === 'monthly') {
            const [year, month] = period.split('-');
            const taskYear = taskDate.getFullYear();
            const taskMonth = taskDate.getMonth() + 1;
            const taskMonthStr = taskMonth < 10 ? '0' + taskMonth : taskMonth.toString();
            include = (taskYear == year && taskMonthStr == month);
        } else if (reportType === 'quarterly') {
            const [year, quarter] = period.split('-Q');
            const taskYear = taskDate.getFullYear();
            const taskQuarter = Math.floor(taskDate.getMonth() / 3) + 1;
            include = (taskYear == year && taskQuarter == quarter);
        } else if (reportType === 'yearly') {
            const taskYear = taskDate.getFullYear();
            include = (taskYear == period);
        }
        
        if (include && (employeeId === 'all' || task.employee_id == employeeId)) {
            reportData.tasks.push(task);
        }
    });
    
    // عرض التقرير
    displayReport(reportData);
    createReportCharts(reportData);
}

// عرض التقرير
function displayReport(reportData) {
    // تحديث ملخص التقرير
    const summaryElement = document.getElementById('reportSummary');
    const detailsElement = document.getElementById('reportDetails');
    
    if (!summaryElement || !detailsElement) return;
    
    let summaryHTML = `
        <div class="summary-stats">
            <div class="summary-stat">
                <span class="stat-label">عدد الموظفين:</span>
                <span class="stat-value">${reportData.employees.length}</span>
            </div>
            <div class="summary-stat">
                <span class="stat-label">عدد التقييمات:</span>
                <span class="stat-value">${reportData.evaluations.length}</span>
            </div>
            <div class="summary-stat">
                <span class="stat-label">عدد المهام:</span>
                <span class="stat-value">${reportData.tasks.length}</span>
            </div>
            <div class="summary-stat">
                <span class="stat-label">المهام المكتملة:</span>
                <span class="stat-value">${reportData.tasks.filter(t => t.status === 'completed').length}</span>
            </div>
        </div>
    `;
    
    // حساب متوسطات التقييم حسب المعايير باستخدام معادلات عالمية
    if (reportData.evaluations.length > 0) {
        let totalWeightedScore = 0;
        let totalWeight = 0;
        const criteriaSums = { discipline: 0, quality: 0, achievement: 0, efficiency: 0, teamwork: 0, integrity: 0 };
        const criteriaWeights = { discipline: 0, quality: 0, achievement: 0, efficiency: 0, teamwork: 0, integrity: 0 };
        
        reportData.evaluations.forEach(evaluation => {
            const criteria = evaluation.criteria;
            const task = systemData.tasks.find(t => t.id === evaluation.task_id);
            const weight = task ? task.weight : 5;
            
            for (const criterion in criteria) {
                if (criteria[criterion]) {
                    criteriaSums[criterion] += criteria[criterion] * weight;
                    criteriaWeights[criterion] += weight;
                }
            }
            
            totalWeightedScore += (evaluation.overall_score || calculateOverallEvaluation(criteria)) * weight;
            totalWeight += weight;
        });
        
        const overallAverage = totalWeight > 0 ? Math.round(totalWeightedScore / totalWeight) : 0;
        
        summaryHTML += `
            <div class="summary-stat">
                <span class="stat-label">متوسط التقييم المرجح:</span>
                <span class="stat-value">${overallAverage}%</span>
            </div>
        `;
        
        summaryHTML += '<div class="criteria-summary"><h4>متوسطات التقييم حسب المعايير:</h4><ul>';
        
        for (const criterion in criteriaSums) {
            const avg = criteriaWeights[criterion] > 0 ? Math.round(criteriaSums[criterion] / criteriaWeights[criterion]) : 0;
            summaryHTML += `<li><strong>${evaluationCriteria[criterion].name}:</strong> ${avg}%</li>`;
        }
        
        summaryHTML += '</ul></div>';
        
        // تفاصيل التقرير
        let detailsHTML = '';
        
        if (reportData.employeeId === 'all') {
            // تقرير لجميع الموظفين
            detailsHTML = '<h4>أداء الموظفين:</h4>';
            
            reportData.employees.forEach(employee => {
                const employeeTasks = reportData.tasks.filter(t => t.employee_id === employee.id);
                const employeeEvals = reportData.evaluations.filter(e => e.employee_id === employee.id);
                const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
                
                const employeeRating = calculateEmployeeWeightedEvaluation(employee.id);
                
                detailsHTML += `
                    <div class="report-item">
                        <h5>${employee.name}</h5>
                        <div class="report-stat">
                            <span>التقييم الشامل:</span>
                            <span>${employeeRating}%</span>
                        </div>
                        <div class="report-stat">
                            <span>المهام المكتملة:</span>
                            <span>${completedTasks} من ${employeeTasks.length}</span>
                        </div>
                    </div>
                `;
            });
        } else {
            // تقرير لموظف واحد
            const employee = reportData.employees[0];
            if (employee) {
                detailsHTML = `
                    <h4>تقرير مفصل للموظف: ${employee.name}</h4>
                    <div class="report-item">
                        <h5>إحصائيات المهام:</h5>
                        <div class="report-stat">
                            <span>إجمالي المهام:</span>
                            <span>${reportData.tasks.length}</span>
                        </div>
                        <div class="report-stat">
                            <span>المهام المكتملة:</span>
                            <span>${reportData.tasks.filter(t => t.status === 'completed').length}</span>
                        </div>
                        <div class="report-stat">
                            <span>المهام قيد التنفيذ:</span>
                            <span>${reportData.tasks.filter(t => t.status === 'pending').length}</span>
                        </div>
                    </div>
                `;
                
                if (reportData.evaluations.length > 0) {
                    detailsHTML += `
                        <div class="report-item">
                            <h5>التقييمات:</h5>
                    `;
                    
                    reportData.evaluations.forEach(evaluation => {
                        const criteria = evaluation.criteria;
                        const overall = evaluation.overall_score || calculateOverallEvaluation(criteria);
                        detailsHTML += `
                            <div class="report-stat">
                                <span>التقييم بتاريخ ${evaluation.date}:</span>
                                <span>${overall}%</span>
                            </div>
                        `;
                    });
                    
                    detailsHTML += `</div>`;
                }
            }
        }
        
        detailsElement.innerHTML = detailsHTML;
    } else {
        summaryHTML += '<p class="no-data">لا توجد بيانات كافية لعرض الرسوم البيانية</p>';
        detailsElement.innerHTML = '<p class="no-data">لا توجد بيانات كافية لعرض تفاصيل التقرير</p>';
    }
    
    summaryElement.innerHTML = summaryHTML;
}

// إنشاء رسوم بيانية للتقرير
function createReportCharts(reportData) {
    // 1. رسم بياني للمعايير (3D Radar Chart)
    const criteriaCanvas = document.getElementById('criteriaChart');
    if (criteriaCanvas && reportData.evaluations.length > 0) {
        const criteriaCtx = criteriaCanvas.getContext('2d');
        
        // تدمير الرسم البياني القديم إذا كان موجوداً
        if (window.criteriaChart && window.criteriaChart instanceof Chart) {
            window.criteriaChart.destroy();
            window.criteriaChart = null;
        }
        
        // جمع بيانات التقييم حسب المعايير باستخدام معادلات عالمية
        const criteriaLabels = [];
        const criteriaAverages = [];
        const criteriaSums = { discipline: 0, quality: 0, achievement: 0, efficiency: 0, teamwork: 0, integrity: 0 };
        const criteriaWeights = { discipline: 0, quality: 0, achievement: 0, efficiency: 0, teamwork: 0, integrity: 0 };
        
        reportData.evaluations.forEach(evaluation => {
            const criteria = evaluation.criteria;
            const task = systemData.tasks.find(t => t.id === evaluation.task_id);
            const weight = task ? task.weight : 5;
            
            for (const criterion in criteria) {
                if (criteria[criterion]) {
                    criteriaSums[criterion] += criteria[criterion] * weight;
                    criteriaWeights[criterion] += weight;
                }
            }
        });
        
        // إعداد البيانات للرسم البياني
        for (const criterion in criteriaSums) {
            criteriaLabels.push(evaluationCriteria[criterion].name);
            const avg = criteriaWeights[criterion] > 0 ? Math.round(criteriaSums[criterion] / criteriaWeights[criterion]) : 0;
            criteriaAverages.push(avg);
        }
        
        window.criteriaChart = new Chart(criteriaCtx, {
            type: 'radar',
            data: {
                labels: criteriaLabels,
                datasets: [{
                    label: 'متوسط التقييم %',
                    data: criteriaAverages,
                    backgroundColor: 'rgba(52, 152, 219, 0.2)',
                    borderColor: 'rgb(52, 152, 219)',
                    borderWidth: 3,
                    pointBackgroundColor: 'rgb(52, 152, 219)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 6,
                    pointHoverRadius: 10,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    r: {
                        beginAtZero: true,
                        max: 100,
                        ticks: {
                            stepSize: 20,
                            font: {
                                size: 12
                            }
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.1)'
                        },
                        pointLabels: {
                            font: {
                                size: 14,
                                weight: 'bold'
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'top',
                        rtl: true,
                        labels: {
                            font: {
                                size: 14
                            }
                        }
                    }
                },
                animation: {
                    duration: 2000,
                    easing: 'easeOutQuart'
                }
            }
        });
    }
    
    // 2. رسم بياني لأداء الموظفين (3D Bar Chart)
    const performanceCanvas = document.getElementById('performanceChart');
    if (performanceCanvas) {
        const performanceCtx = performanceCanvas.getContext('2d');
        
        // تدمير الرسم البياني القديم إذا كان موجوداً
        if (window.performanceChart && window.performanceChart instanceof Chart) {
            window.performanceChart.destroy();
            window.performanceChart = null;
        }
        
        if (reportData.employeeId === 'all' && reportData.employees.length > 0) {
            // جمع بيانات الموظفين إذا كان التقرير لجميع الموظفين
            const employeeNames = [];
            const employeeRatings = [];
            
            reportData.employees.forEach(employee => {
                const employeeEvals = reportData.evaluations.filter(e => e.employee_id === employee.id);
                if (employeeEvals.length > 0) {
                    employeeNames.push(employee.name);
                    
                    // حساب التقييم المرجح للموظف باستخدام معادلة عالمية
                    let weightedSum = 0;
                    let totalWeight = 0;
                    
                    employeeEvals.forEach(evaluation => {
                        const criteria = evaluation.criteria;
                        const task = systemData.tasks.find(t => t.id === evaluation.task_id);
                        const weight = task ? task.weight : 5;
                        const overall = evaluation.overall_score || calculateOverallEvaluation(criteria);
                        
                        weightedSum += overall * weight;
                        totalWeight += weight;
                    });
                    
                    employeeRatings.push(totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0);
                }
            });
            
            if (employeeNames.length > 0) {
                window.performanceChart = new Chart(performanceCtx, {
                    type: 'bar',
                    data: {
                        labels: employeeNames,
                        datasets: [{
                            label: 'التقييم الشامل %',
                            data: employeeRatings,
                            backgroundColor: 'rgba(46, 204, 113, 0.7)',
                            borderColor: 'rgb(46, 204, 113)',
                            borderWidth: 2,
                            hoverBackgroundColor: 'rgba(39, 174, 96, 0.9)',
                            hoverBorderColor: 'rgb(39, 174, 96)',
                            hoverBorderWidth: 3,
                            borderRadius: 8,
                            borderSkipped: false
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: true,
                        scales: {
                            y: {
                                beginAtZero: true,
                                max: 100,
                                title: {
                                    display: true,
                                    text: 'التقييم %',
                                    font: {
                                        size: 14,
                                        weight: 'bold'
                                    }
                                },
                                grid: {
                                    color: 'rgba(0,0,0,0.1)',
                                    drawBorder: false
                                },
                                ticks: {
                                    font: {
                                        size: 12
                                    }
                                }
                            },
                            x: {
                                ticks: {
                                    font: {
                                        size: 12
                                    }
                                },
                                grid: {
                                    display: false
                                }
                            }
                        },
                        plugins: {
                            legend: {
                                display: false
                            }
                        },
                        animation: {
                            duration: 1000,
                            easing: 'easeOutBounce'
                        }
                    }
                });
            }
        }
    }
    
    // 3. رسم بياني شامل (3D Line Chart)
    const comprehensiveCanvas = document.getElementById('comprehensiveChart');
    if (comprehensiveCanvas) {
        const comprehensiveCtx = comprehensiveCanvas.getContext('2d');
        
        // تدمير الرسم البياني القديم إذا كان موجوداً
        if (window.comprehensiveChart && window.comprehensiveChart instanceof Chart) {
            window.comprehensiveChart.destroy();
            window.comprehensiveChart = null;
        }
        
        if (reportData.evaluations.length > 0) {
            // تجميع البيانات حسب التاريخ مع مراعاة الأوزان العالمية
            const dateMap = {};
            const weightMap = {};
            
            reportData.evaluations.forEach(evaluation => {
                const date = evaluation.date;
                const criteria = evaluation.criteria;
                const overall = evaluation.overall_score || calculateOverallEvaluation(criteria);
                const task = systemData.tasks.find(t => t.id === evaluation.task_id);
                const weight = task ? task.weight : 5;
                
                if (!dateMap[date]) {
                    dateMap[date] = 0;
                    weightMap[date] = 0;
                }
                
                dateMap[date] += overall * weight;
                weightMap[date] += weight;
            });
            
            const dates = Object.keys(dateMap).sort();
            const averages = dates.map(date => {
                return Math.round(dateMap[date] / weightMap[date]);
            });
            
            if (dates.length > 0) {
                window.comprehensiveChart = new Chart(comprehensiveCtx, {
                    type: 'line',
                    data: {
                        labels: dates.map(d => formatDate(d)),
                        datasets: [{
                            label: 'متوسط التقييم الشامل %',
                            data: averages,
                            backgroundColor: 'rgba(52, 152, 219, 0.1)',
                            borderColor: 'rgb(52, 152, 219)',
                            borderWidth: 4,
                            fill: true,
                            tension: 0.4,
                            pointBackgroundColor: 'rgb(52, 152, 219)',
                            pointBorderColor: '#fff',
                            pointBorderWidth: 3,
                            pointRadius: 7,
                            pointHoverRadius: 12
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: true,
                        scales: {
                            y: {
                                beginAtZero: true,
                                max: 100,
                                title: {
                                    display: true,
                                    text: 'النسبة المئوية',
                                    font: {
                                        size: 14,
                                        weight: 'bold'
                                    }
                                },
                                grid: {
                                    color: 'rgba(0,0,0,0.1)'
                                },
                                ticks: {
                                    font: {
                                        size: 12
                                    }
                                }
                            },
                            x: {
                                title: {
                                    display: true,
                                    text: 'التاريخ',
                                    font: {
                                        size: 14,
                                        weight: 'bold'
                                    }
                                },
                                grid: {
                                    color: 'rgba(0,0,0,0.1)'
                                },
                                ticks: {
                                    font: {
                                        size: 12
                                    }
                                }
                            }
                        },
                        plugins: {
                            legend: {
                                position: 'top',
                                rtl: true,
                                labels: {
                                    font: {
                                        size: 14
                                    }
                                }
                            }
                        },
                        animation: {
                            duration: 2000,
                            easing: 'easeOutQuart'
                        }
                    }
                });
            }
        }
    }
}

// تصدير التقرير
function exportReport() {
    alert('تم تصدير التقرير بنجاح! (في النسخة الكاملة، سيتم تصدير التقرير كملف PDF أو Excel)');
}

// تحديث لوحة تحكم الموظف
async function updateEmployeeDashboard() {
    if (!systemData.currentUser) return;
    
    const employeeId = systemData.currentUser.id;
    
    try {
        // جلب مهام الموظف من Supabase
        const { data: employeeTasks, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('employee_id', employeeId);
        
        if (error) {
            console.error('خطأ في جلب مهام الموظف:', error);
            employeeTasks = systemData.tasks.filter(t => t.employee_id === employeeId);
        } else {
            // تحديث البيانات المحلية
            systemData.tasks = systemData.tasks.filter(t => t.employee_id !== employeeId);
            systemData.tasks.push(...employeeTasks);
        }
        
        // حساب المهام باستخدام معادلات عالمية
        const totalTasks = employeeTasks.length;
        const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
        const pendingTasks = employeeTasks.filter(t => t.status === 'pending').length;
        
        // حساب المهام المتأخرة
        const today = new Date().toISOString().split('T')[0];
        const overdueTasks = employeeTasks.filter(t => {
            if (t.status === 'pending' && t.deadline) {
                return t.deadline < today;
            }
            return false;
        }).length;
        
        // حساب معدل إنجاز المهام باستخدام معادلة عالمية
        const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
        
        // حساب متوسط جودة العمل باستخدام معادلة عالمية
        const avgQuality = calculateEmployeeAverageCriterion(employeeId, 'quality');
        
        // حساب معدل الالتزام بالوقت باستخدام معادلة عالمية
        const timeAdherence = calculateTimeAdherence(employeeId);
        
        // حساب درجة التعاون باستخدام معادلة عالمية
        const collaborationScore = calculateEmployeeAverageCriterion(employeeId, 'teamwork');
        
        // حساب التقييم الحالي باستخدام معادلة عالمية مرجحة
        const currentRating = calculateEmployeeWeightedEvaluation(employeeId);
        
        // تحديث العرض
        document.getElementById('empCompletedTasks').textContent = completedTasks;
        document.getElementById('empPendingTasks').textContent = pendingTasks;
        document.getElementById('empOverdueTasks').textContent = overdueTasks;
        document.getElementById('empCurrentRating').textContent = currentRating + '%';
        document.getElementById('empTaskCompletionRate').textContent = taskCompletionRate + '%';
        document.getElementById('empAvgQuality').textContent = avgQuality + '%';
        document.getElementById('empTimeAdherence').textContent = timeAdherence + '%';
        document.getElementById('empCollaborationScore').textContent = collaborationScore + '%';
        
        // تحديث اسم الموظف
        document.getElementById('employeeName').textContent = systemData.currentUser.name;
        
        // تحديث الإنجازات الأخيرة
        updateEmployeeAchievements(employeeId);
        
        // تحديث الإعلانات
        await updateEmployeeAnnouncementsList();
        
    } catch (error) {
        console.error('خطأ في تحديث لوحة الموظف:', error);
        // استخدام البيانات المحلية
        const employeeTasks = systemData.tasks.filter(t => t.employee_id === employeeId);
        const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
        const pendingTasks = employeeTasks.filter(t => t.status === 'pending').length;
        
        document.getElementById('empCompletedTasks').textContent = completedTasks;
        document.getElementById('empPendingTasks').textContent = pendingTasks;
    }
}

// حساب معدل الالتزام بالوقت باستخدام معادلة عالمية
function calculateTimeAdherence(employeeId) {
    const employeeTasks = systemData.tasks.filter(t => 
        t.employee_id === employeeId && t.status === 'completed'
    );
    
    if (employeeTasks.length === 0) return 0;
    
    let onTimeTasks = 0;
    
    employeeTasks.forEach(task => {
        const completionDate = task.completion_date;
        const deadline = task.deadline;
        
        if (completionDate && deadline) {
            const completion = new Date(completionDate);
            const deadlineDate = new Date(deadline);
            
            // إذا تم الإنجاز قبل أو في يوم الموعد النهائي
            if (completion <= deadlineDate) {
                onTimeTasks++;
            }
        }
    });
    
    return Math.round((onTimeTasks / employeeTasks.length) * 100);
}

// حساب متوسط معيار محدد للموظف باستخدام معادلة عالمية
function calculateEmployeeAverageCriterion(employeeId, criterion) {
    const employeeEvaluations = systemData.evaluations.filter(e => 
        e.employee_id === employeeId
    );
    
    if (employeeEvaluations.length === 0) return 0;
    
    let total = 0;
    let count = 0;
    
    employeeEvaluations.forEach(evaluation => {
        const criteria = evaluation.criteria;
        if (criteria && criteria[criterion]) {
            total += criteria[criterion];
            count++;
        }
    });
    
    return count > 0 ? Math.round(total / count) : 0;
}

// تحديث إنجازات الموظف
function updateEmployeeAchievements(employeeId) {
    const achievementsContainer = document.getElementById('empAchievements');
    if (!achievementsContainer) return;
    
    achievementsContainer.innerHTML = '';
    
    // الحصول على آخر 3 مهام مكتملة
    const completedTasks = systemData.tasks
        .filter(t => t.employee_id === employeeId && t.status === 'completed')
        .sort((a, b) => new Date(b.completion_date) - new Date(a.completion_date))
        .slice(0, 3);
    
    if (completedTasks.length === 0) {
        achievementsContainer.innerHTML = '<p class="no-data">لا توجد إنجازات مسجلة بعد</p>';
        return;
    }
    
    completedTasks.forEach(task => {
        const achievementElement = document.createElement('div');
        achievementElement.className = 'achievement';
        achievementElement.innerHTML = `
            <h4>${task.title}</h4>
            <p>تم إكمالها في: ${task.completion_date}</p>
            <div class="achievement-badge">
                <i class="fas fa-trophy"></i> إنجاز
            </div>
        `;
        
        achievementsContainer.appendChild(achievementElement);
    });
}

// تحديث الإعلانات للموظف
async function updateEmployeeAnnouncementsList() {
    const announcementsContainer = document.getElementById('empAnnouncementsList');
    if (!announcementsContainer) return;
    
    announcementsContainer.innerHTML = '';
    
    try {
        // جلب الإعلانات من Supabase
        const { data: announcements, error } = await supabaseClient
            .from('announcements')
            .select('*')
            .order('date', { ascending: false })
            .limit(3);
        
        if (error) {
            console.error('خطأ في جلب الإعلانات:', error);
            announcements = systemData.announcements;
        } else {
            systemData.announcements = announcements || [];
        }
        
        if (!announcements || announcements.length === 0) {
            announcementsContainer.innerHTML = '<p class="no-data">لا توجد إعلانات حالياً</p>';
            return;
        }
        
        announcements.forEach(announcement => {
            const announcementElement = document.createElement('div');
            announcementElement.className = 'announcement';
            announcementElement.innerHTML = `
                <h4>${announcement.title}</h4>
                <p>${announcement.content}</p>
                <span class="date">${announcement.date}</span>
            `;
            
            announcementsContainer.appendChild(announcementElement);
        });
        
    } catch (error) {
        console.error('خطأ في تحديث الإعلانات:', error);
        announcementsContainer.innerHTML = '<p class="error">خطأ في تحميل الإعلانات</p>';
    }
}

// تحميل مهام الموظف
async function loadEmployeeTasks() {
    if (!systemData.currentUser) return;
    
    const employeeId = systemData.currentUser.id;
    const tasksList = document.getElementById('empTasksList');
    if (!tasksList) return;
    
    tasksList.innerHTML = '';
    
    try {
        // جلب مهام الموظف من Supabase
        const { data: employeeTasks, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('employee_id', employeeId);
        
        if (error) {
            console.error('خطأ في جلب مهام الموظف:', error);
            employeeTasks = systemData.tasks.filter(t => t.employee_id === employeeId);
        }
        
        if (!employeeTasks || employeeTasks.length === 0) {
            tasksList.innerHTML = '<p class="no-data">لا توجد مهام مخصصة لك حالياً</p>';
            return;
        }
        
        employeeTasks.forEach(task => {
            const taskElement = document.createElement('div');
            taskElement.className = `task-item ${task.status}`;
            taskElement.setAttribute('data-status', task.status);
            taskElement.style.display = 'block';
            
            // تحديد حالة المهمة
            let statusBadge = '';
            if (task.status === 'completed') {
                statusBadge = '<span class="status-badge completed"><i class="fas fa-check-circle"></i> مكتملة</span>';
            } else {
                const today = new Date().toISOString().split('T')[0];
                if (task.deadline && task.deadline < today) {
                    statusBadge = '<span class="status-badge overdue"><i class="fas fa-exclamation-triangle"></i> متأخرة</span>';
                } else {
                    statusBadge = '<span class="status-badge pending"><i class="fas fa-clock"></i> قيد التنفيذ</span>';
                }
            }
            
            taskElement.innerHTML = `
                <div class="task-header">
                    <div class="task-title">${task.title}</div>
                    <div class="task-status">
                        ${statusBadge}
                        <div class="task-priority priority-${task.priority}">${getPriorityName(task.priority)}</div>
                    </div>
                </div>
                <div class="task-body">
                    <p>${task.description}</p>
                    <div class="task-meta">
                        <span><i class="fas fa-calendar-plus"></i> تاريخ الإضافة: ${task.created_date}</span>
                        <span><i class="fas fa-calendar-alt"></i> موعد التسليم: ${task.deadline}</span>
                        <span><i class="fas fa-weight-hanging"></i> وزن المهمة: ${task.weight}/10</span>
                    </div>
                    <div class="task-actions">
                        ${task.status === 'pending' ? 
                            `<button class="btn-small btn-primary" onclick="completeTaskWithMCQ(${task.id})">
                                <i class="fas fa-check"></i> إكمال المهمة
                            </button>` : 
                            `<button class="btn-small btn-warning" onclick="editTaskCompletion(${task.id})">
                                <i class="fas fa-edit"></i> تعديل الإجابات
                            </button>`
                        }
                        <button class="btn-small btn-secondary" onclick="viewTaskDetails(${task.id})">
                            <i class="fas fa-info-circle"></i> التفاصيل
                        </button>
                    </div>
                </div>
            `;
            
            tasksList.appendChild(taskElement);
        });
        
    } catch (error) {
        console.error('خطأ في تحميل مهام الموظف:', error);
        tasksList.innerHTML = '<p class="error">خطأ في تحميل المهام</p>';
    }
}

// إكمال المهمة باختيار من متعدد
function completeTaskWithMCQ(taskId) {
    const task = systemData.tasks.find(t => t.id === taskId);
    
    if (!task) {
        alert('المهمة غير موجودة');
        return;
    }
    
    const modalContent = document.getElementById('completeTaskForm');
    if (!modalContent) return;
    
    modalContent.innerHTML = `
        <div class="complete-task-form">
            <h3>إكمال المهمة: ${task.title}</h3>
            <p>يرجى الإجابة على الأسئلة التالية لتقييم إنجاز المهمة:</p>
            
            <div class="mcq-question">
                <h4>1. كم كانت دقة إنجاز المهمة؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="accuracy" value="100"> ممتاز (100%)</label>
                    <label><input type="radio" name="accuracy" value="85"> جيد جداً (85%)</label>
                    <label><input type="radio" name="accuracy" value="70" checked> جيد (70%)</label>
                    <label><input type="radio" name="accuracy" value="50"> متوسط (50%)</label>
                    <label><input type="radio" name="accuracy" value="30"> ضعيف (30%)</label>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>2. هل تم إنجاز المهمة في الوقت المحدد؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="timing" value="100"> قبل الموعد (100%)</label>
                    <label><input type="radio" name="timing" value="90" checked> في الموعد (90%)</label>
                    <label><input type="radio" name="timing" value="70"> بعد الموعد بقليل (70%)</label>
                    <label><input type="radio" name="timing" value="50"> بعد الموعد بكثير (50%)</label>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>3. هل احتاجت المهمة إلى مساعدة من الآخرين؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="help" value="100" id="helpNone"> لا، تم إنجازها بشكل مستقل (100%)</label>
                    <label><input type="radio" name="help" value="80" id="helpLittle"> قليل من المساعدة (80%)</label>
                    <label><input type="radio" name="help" value="60" id="helpMedium"> مساعدة متوسطة (60%)</label>
                    <label><input type="radio" name="help" value="40" id="helpMuch"> الكثير من المساعدة (40%)</label>
                </div>
                <div class="comment-field" id="helpCommentField">
                    <label for="helpComment">من ساعدك في إنجاز المهمة؟</label>
                    <textarea id="helpComment" rows="2" placeholder="أدخل اسم الشخص أو الأشخاص الذين ساعدوك"></textarea>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>4. هل واجهت صعوبات أثناء الإنجاز؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="difficulty" value="100" id="difficultyNone" checked> لا توجد صعوبات (100%)</label>
                    <label><input type="radio" name="difficulty" value="80" id="difficultyLittle"> صعوبات بسيطة (80%)</label>
                    <label><input type="radio" name="difficulty" value="60" id="difficultyMedium"> صعوبات متوسطة (60%)</label>
                    <label><input type="radio" name="difficulty" value="40" id="difficultyMuch"> صعوبات كبيرة (40%)</label>
                </div>
                <div class="comment-field" id="difficultyCommentField">
                    <label for="difficultyComment">ما هي الصعوبات التي واجهتها؟</label>
                    <textarea id="difficultyComment" rows="2" placeholder="صف الصعوبات التي واجهتك"></textarea>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>5. هل أنت راضٍ عن جودة العمل النهائي؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="satisfaction" value="100"> راضٍ تماماً (100%)</label>
                    <label><input type="radio" name="satisfaction" value="85" checked> راضٍ إلى حد كبير (85%)</label>
                    <label><input type="radio" name="satisfaction" value="70"> راضٍ (70%)</label>
                    <label><input type="radio" name="satisfaction" value="50"> غير راضٍ (50%)</label>
                </div>
            </div>
            
            <div class="additional-comments">
                <h4>ملاحظات إضافية (اختياري)</h4>
                <textarea id="additionalComments" rows="3" placeholder="أي ملاحظات إضافية تريد إضافتها..."></textarea>
            </div>
            
            <button id="submitCompletionBtn" class="btn-primary" onclick="submitTaskCompletion(${taskId})">تأكيد الإنجاز</button>
        </div>
    `;
    
    document.getElementById('completeTaskModal').style.display = 'block';
    
    // إضافة أحداث لعرض/إخفاء حقول التعليق
    document.getElementById('helpNone').addEventListener('change', function() {
        document.getElementById('helpCommentField').classList.remove('show');
    });
    
    ['helpLittle', 'helpMedium', 'helpMuch'].forEach(id => {
        document.getElementById(id).addEventListener('change', function() {
            document.getElementById('helpCommentField').classList.add('show');
        });
    });
    
    document.getElementById('difficultyNone').addEventListener('change', function() {
        document.getElementById('difficultyCommentField').classList.remove('show');
    });
    
    ['difficultyLittle', 'difficultyMedium', 'difficultyMuch'].forEach(id => {
        document.getElementById(id).addEventListener('change', function() {
            document.getElementById('difficultyCommentField').classList.add('show');
        });
    });
}

// تقديم إكمال المهمة
async function submitTaskCompletion(taskId) {
    const task = systemData.tasks.find(t => t.id === taskId);
    
    if (!task) {
        alert('المهمة غير موجودة');
        return;
    }
    
    // جمع الإجابات
    const accuracy = parseInt(document.querySelector('input[name="accuracy"]:checked').value);
    const timing = parseInt(document.querySelector('input[name="timing"]:checked').value);
    const help = parseInt(document.querySelector('input[name="help"]:checked').value);
    const difficulty = parseInt(document.querySelector('input[name="difficulty"]:checked').value);
    const satisfaction = parseInt(document.querySelector('input[name="satisfaction"]:checked').value);
    
    // جمع التعليقات
    const helpComment = document.getElementById('helpComment')?.value || '';
    const difficultyComment = document.getElementById('difficultyComment')?.value || '';
    const additionalComments = document.getElementById('additionalComments')?.value || '';
    
    // حساب التقييم بناءً على الإجابات باستخدام معادلة عالمية مرجحة
    const calculatedCriteria = {
        discipline: Math.round((timing * 0.4 + 100 * 0.6)),
        quality: Math.round((accuracy * 0.6 + satisfaction * 0.4)),
        achievement: 100,
        efficiency: Math.round((timing * 0.7 + 100 * 0.3)),
        teamwork: help,
        integrity: 100
    };
    
    // تطبيق معاملات التصحيح العالمية
    if (timing < 90) calculatedCriteria.discipline *= CORRECTION_FACTORS.overdueTask;
    if (help < 100) calculatedCriteria.teamwork *= CORRECTION_FACTORS.difficultyAssistance;
    if (timing === 100) calculatedCriteria.efficiency *= CORRECTION_FACTORS.earlyCompletion;
    if (satisfaction === 100) calculatedCriteria.quality *= CORRECTION_FACTORS.highQuality;
    if (help > 80) calculatedCriteria.teamwork *= CORRECTION_FACTORS.excellentTeamwork;
    
    // ✅ الحل: إضافة التحقق من الحدود
    for (let key in calculatedCriteria) {
        // التأكد من أن القيمة بين 0 و 100
        calculatedCriteria[key] = Math.max(0, Math.min(100, calculatedCriteria[key]));
        // تقريب القيمة
        calculatedCriteria[key] = Math.round(calculatedCriteria[key]);
    }
    
    // جمع التعليقات في كائن واحد
    const completionComments = {
        accuracy: accuracy,
        timing: timing,
        help: help,
        difficulty: difficulty,
        satisfaction: satisfaction,
        helpComment: helpComment,
        difficultyComment: difficultyComment,
        additional: additionalComments
    };
    
    try {
        // تحديث حالة المهمة في Supabase
        const { error: taskError } = await supabaseClient
            .from('tasks')
            .update({
                status: 'completed',
                completion_date: new Date().toISOString().split('T')[0],
                completion_comments: completionComments
            })
            .eq('id', taskId);
        
        if (taskError) {
            console.error('خطأ في تحديث المهمة:', taskError);
            throw taskError;
        }
        
        // إضافة التقييم في Supabase
        const newEvaluation = {
            employee_id: systemData.currentUser.id,
            date: new Date().toISOString().split('T')[0],
            criteria: calculatedCriteria,
            task_id: taskId,
            calculated: true,
            overall_score: calculateOverallEvaluation(calculatedCriteria),
            comments: completionComments
        };
        
        const { data: insertedEvaluation, error: evaluationsError } = await supabaseClient
            .from('evaluations')
            .insert([newEvaluation])
            .select();
        
        if (evaluationsError) {
            console.error('خطأ في إضافة التقييم:', evaluationsError);
            throw evaluationsError;
        }
        
        // تحديث البيانات المحلية
        task.status = 'completed';
        task.completion_date = new Date().toISOString().split('T')[0];
        task.completion_comments = completionComments;
        
        if (insertedEvaluation && insertedEvaluation.length > 0) {
            systemData.evaluations.push(insertedEvaluation[0]);
        }
        
        saveToLocalStorage();
        
        // إرسال إشعار للمدير
        const manager = systemData.users.find(u => u.type === 'manager');
        if (manager) {
            await sendNotification({
                userId: manager.id,
                title: 'مهمة مكتملة',
                message: `قام الموظف ${systemData.currentUser.name} بإكمال المهمة: ${task.title}`,
                type: 'task_completed',
                link: 'employees',
                read: false
            });
        }
        
        // إغلاق النافذة المنبثقة
        document.getElementById('completeTaskModal').style.display = 'none';
        
        // إعادة تحميل المهام
        await loadEmployeeTasks();
        
        // تحديث لوحة التحكم
        updateEmployeeDashboard();
        
        alert('تم إكمال المهمة بنجاح! تم حساب التقييم تلقائياً بناءً على إجاباتك.');
        
    } catch (error) {
        console.error('خطأ في إكمال المهمة:', error);
        alert('خطأ في حفظ البيانات. تم الحفظ محلياً فقط.');
        
        // الحفظ محلياً
        task.status = 'completed';
        task.completion_date = new Date().toISOString().split('T')[0];
        task.completion_comments = completionComments;
        
        const newEvaluation = {
            id: systemData.evaluations.length + 1,
            employee_id: systemData.currentUser.id,
            date: new Date().toISOString().split('T')[0],
            criteria: calculatedCriteria,
            task_id: taskId,
            calculated: true,
            overall_score: calculateOverallEvaluation(calculatedCriteria),
            comments: completionComments
        };
        
        systemData.evaluations.push(newEvaluation);
        saveToLocalStorage();
        
        document.getElementById('completeTaskModal').style.display = 'none';
        loadEmployeeTasks();
        updateEmployeeDashboard();
    }
}

// تعديل إكمال المهمة بشكل كامل
async function editTaskCompletion(taskId) {
    const task = systemData.tasks.find(t => t.id === taskId);
    const evaluation = systemData.evaluations.find(e => e.task_id === taskId);
    
    if (!task) {
        alert('المهمة غير موجودة');
        return;
    }
    
    const modalContent = document.getElementById('editTaskForm');
    if (!modalContent) return;
    
    // استخراج التعليقات الموجودة
    const comments = evaluation?.comments || task.completion_comments || {};
    
    // تعيين القيم الافتراضية للإجابات
    const accuracyValue = comments.accuracy || 70;
    const timingValue = comments.timing || 90;
    const helpValue = comments.help || 100;
    const difficultyValue = comments.difficulty || 100;
    const satisfactionValue = comments.satisfaction || 85;
    
    modalContent.innerHTML = `
        <div class="edit-task-form">
            <h3>تعديل إكمال المهمة: ${task.title}</h3>
            <p>يمكنك تعديل جميع الإجابات والتعليقات للمهمة.</p>
            
            <div class="mcq-question">
                <h4>1. كم كانت دقة إنجاز المهمة؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="editAccuracy" value="100" ${accuracyValue == 100 ? 'checked' : ''}> ممتاز (100%)</label>
                    <label><input type="radio" name="editAccuracy" value="85" ${accuracyValue == 85 ? 'checked' : ''}> جيد جداً (85%)</label>
                    <label><input type="radio" name="editAccuracy" value="70" ${accuracyValue == 70 ? 'checked' : ''}> جيد (70%)</label>
                    <label><input type="radio" name="editAccuracy" value="50" ${accuracyValue == 50 ? 'checked' : ''}> متوسط (50%)</label>
                    <label><input type="radio" name="editAccuracy" value="30" ${accuracyValue == 30 ? 'checked' : ''}> ضعيف (30%)</label>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>2. هل تم إنجاز المهمة في الوقت المحدد؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="editTiming" value="100" ${timingValue == 100 ? 'checked' : ''}> قبل الموعد (100%)</label>
                    <label><input type="radio" name="editTiming" value="90" ${timingValue == 90 ? 'checked' : ''}> في الموعد (90%)</label>
                    <label><input type="radio" name="editTiming" value="70" ${timingValue == 70 ? 'checked' : ''}> بعد الموعد بقليل (70%)</label>
                    <label><input type="radio" name="editTiming" value="50" ${timingValue == 50 ? 'checked' : ''}> بعد الموعد بكثير (50%)</label>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>3. هل احتاجت المهمة إلى مساعدة من الآخرين؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="editHelp" value="100" id="editHelpNone" ${helpValue == 100 ? 'checked' : ''}> لا، تم إنجازها بشكل مستقل (100%)</label>
                    <label><input type="radio" name="editHelp" value="80" id="editHelpLittle" ${helpValue == 80 ? 'checked' : ''}> قليل من المساعدة (80%)</label>
                    <label><input type="radio" name="editHelp" value="60" id="editHelpMedium" ${helpValue == 60 ? 'checked' : ''}> مساعدة متوسطة (60%)</label>
                    <label><input type="radio" name="editHelp" value="40" id="editHelpMuch" ${helpValue == 40 ? 'checked' : ''}> الكثير من المساعدة (40%)</label>
                </div>
                <div class="comment-field" id="editHelpCommentField" ${helpValue == 100 ? '' : 'style="display: block;"'}>
                    <label for="editHelpComment">من ساعدك في إنجاز المهمة؟</label>
                    <textarea id="editHelpComment" rows="2" placeholder="أدخل اسم الشخص أو الأشخاص الذين ساعدوك">${comments.helpComment || ''}</textarea>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>4. هل واجهت صعوبات أثناء الإنجاز؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="editDifficulty" value="100" id="editDifficultyNone" ${difficultyValue == 100 ? 'checked' : ''}> لا توجد صعوبات (100%)</label>
                    <label><input type="radio" name="editDifficulty" value="80" id="editDifficultyLittle" ${difficultyValue == 80 ? 'checked' : ''}> صعوبات بسيطة (80%)</label>
                    <label><input type="radio" name="editDifficulty" value="60" id="editDifficultyMedium" ${difficultyValue == 60 ? 'checked' : ''}> صعوبات متوسطة (60%)</label>
                    <label><input type="radio" name="editDifficulty" value="40" id="editDifficultyMuch" ${difficultyValue == 40 ? 'checked' : ''}> صعوبات كبيرة (40%)</label>
                </div>
                <div class="comment-field" id="editDifficultyCommentField" ${difficultyValue == 100 ? '' : 'style="display: block;"'}>
                    <label for="editDifficultyComment">ما هي الصعوبات التي واجهتها؟</label>
                    <textarea id="editDifficultyComment" rows="2" placeholder="صف الصعوبات التي واجهتك">${comments.difficultyComment || ''}</textarea>
                </div>
            </div>
            
            <div class="mcq-question">
                <h4>5. هل أنت راضٍ عن جودة العمل النهائي؟</h4>
                <div class="mcq-options">
                    <label><input type="radio" name="editSatisfaction" value="100" ${satisfactionValue == 100 ? 'checked' : ''}> راضٍ تماماً (100%)</label>
                    <label><input type="radio" name="editSatisfaction" value="85" ${satisfactionValue == 85 ? 'checked' : ''}> راضٍ إلى حد كبير (85%)</label>
                    <label><input type="radio" name="editSatisfaction" value="70" ${satisfactionValue == 70 ? 'checked' : ''}> راضٍ (70%)</label>
                    <label><input type="radio" name="editSatisfaction" value="50" ${satisfactionValue == 50 ? 'checked' : ''}> غير راضٍ (50%)</label>
                </div>
            </div>
            
            <div class="additional-comments">
                <h4>ملاحظات إضافية (اختياري)</h4>
                <textarea id="editAdditionalComments" rows="3" placeholder="أي ملاحظات إضافية تريد إضافتها...">${comments.additional || ''}</textarea>
            </div>
            
            <div class="form-buttons">
                <button id="saveEditBtn" class="btn-primary" onclick="updateTaskCompletion(${taskId})">حفظ التعديلات</button>
                <button class="btn-secondary" onclick="document.getElementById('editTaskModal').style.display='none'">إلغاء</button>
            </div>
        </div>
    `;
    
    document.getElementById('editTaskModal').style.display = 'block';
    
    // إضافة أحداث لعرض/إخفاء حقول التعليق
    document.getElementById('editHelpNone').addEventListener('change', function() {
        document.getElementById('editHelpCommentField').style.display = 'none';
    });
    
    ['editHelpLittle', 'editHelpMedium', 'editHelpMuch'].forEach(id => {
        document.getElementById(id).addEventListener('change', function() {
            document.getElementById('editHelpCommentField').style.display = 'block';
        });
    });
    
    document.getElementById('editDifficultyNone').addEventListener('change', function() {
        document.getElementById('editDifficultyCommentField').style.display = 'none';
    });
    
    ['editDifficultyLittle', 'editDifficultyMedium', 'editDifficultyMuch'].forEach(id => {
        document.getElementById(id).addEventListener('change', function() {
            document.getElementById('editDifficultyCommentField').style.display = 'block';
        });
    });
}

// تحديث إكمال المهمة
async function updateTaskCompletion(taskId) {
    const task = systemData.tasks.find(t => t.id === taskId);
    const evaluation = systemData.evaluations.find(e => e.task_id === taskId);
    
    if (!task) {
        alert('المهمة غير موجودة');
        return;
    }
    
    // جمع الإجابات المعدلة
    const accuracy = parseInt(document.querySelector('input[name="editAccuracy"]:checked').value);
    const timing = parseInt(document.querySelector('input[name="editTiming"]:checked').value);
    const help = parseInt(document.querySelector('input[name="editHelp"]:checked').value);
    const difficulty = parseInt(document.querySelector('input[name="editDifficulty"]:checked').value);
    const satisfaction = parseInt(document.querySelector('input[name="editSatisfaction"]:checked').value);
    
    // جمع التعليقات المعدلة
    const helpComment = document.getElementById('editHelpComment')?.value || '';
    const difficultyComment = document.getElementById('editDifficultyComment')?.value || '';
    const additionalComments = document.getElementById('editAdditionalComments')?.value || '';
    
    // حساب التقييم بناءً على الإجابات المعدلة باستخدام معادلة عالمية
    const calculatedCriteria = {
        discipline: Math.round((timing * 0.4 + 100 * 0.6)),
        quality: Math.round((accuracy * 0.6 + satisfaction * 0.4)),
        achievement: 100,
        efficiency: Math.round((timing * 0.7 + 100 * 0.3)),
        teamwork: help,
        integrity: 100
    };
    
    // تطبيق معاملات التصحيح العالمية
    if (timing < 90) calculatedCriteria.discipline *= CORRECTION_FACTORS.overdueTask;
    if (help < 100) calculatedCriteria.teamwork *= CORRECTION_FACTORS.difficultyAssistance;
    if (timing === 100) calculatedCriteria.efficiency *= CORRECTION_FACTORS.earlyCompletion;
    if (satisfaction === 100) calculatedCriteria.quality *= CORRECTION_FACTORS.highQuality;
    if (help > 80) calculatedCriteria.teamwork *= CORRECTION_FACTORS.excellentTeamwork;
    
    // ✅ الحل: إضافة التحقق من الحدود
    for (let key in calculatedCriteria) {
        // التأكد من أن القيمة بين 0 و 100
        calculatedCriteria[key] = Math.max(0, Math.min(100, calculatedCriteria[key]));
        // تقريب القيمة
        calculatedCriteria[key] = Math.round(calculatedCriteria[key]);
    }
    
    // جمع التعليقات في كائن واحد
    const updatedComments = {
        accuracy: accuracy,
        timing: timing,
        help: help,
        difficulty: difficulty,
        satisfaction: satisfaction,
        helpComment: helpComment,
        difficultyComment: difficultyComment,
        additional: additionalComments
    };
    
    try {
        // تحديث المهمة في Supabase
        const { error: taskError } = await supabaseClient
            .from('tasks')
            .update({
                completion_comments: updatedComments
            })
            .eq('id', taskId);
        
        if (taskError) {
            console.error('خطأ في تحديث المهمة:', taskError);
            throw taskError;
        }
        
        // تحديث التقييم في Supabase (إن وجد)
        if (evaluation) {
            const { error: evalError } = await supabaseClient
                .from('evaluations')
                .update({
                    criteria: calculatedCriteria,
                    overall_score: calculateOverallEvaluation(calculatedCriteria),
                    comments: updatedComments
                })
                .eq('task_id', taskId);
            
            if (evalError) {
                console.error('خطأ في تحديث التقييم:', evalError);
                throw evalError;
            }
        }
        
        // تحديث البيانات المحلية
        task.completion_comments = updatedComments;
        
        if (evaluation) {
            evaluation.criteria = calculatedCriteria;
            evaluation.overall_score = calculateOverallEvaluation(calculatedCriteria);
            evaluation.comments = updatedComments;
        }
        
        saveToLocalStorage();
        
        // إغلاق النافذة المنبثقة
        document.getElementById('editTaskModal').style.display = 'none';
        
        // تحديث العرض
        await loadEmployeeTasks();
        updateEmployeePerformance();
        
        alert('تم تحديث إجابات المهمة بنجاح!');
        
    } catch (error) {
        console.error('خطأ في تحديث إجابات المهمة:', error);
        alert('خطأ في حفظ التعديلات. تم الحفظ محلياً فقط.');
        
        // الحفظ محلياً
        task.completion_comments = updatedComments;
        
        if (evaluation) {
            evaluation.criteria = calculatedCriteria;
            evaluation.overall_score = calculateOverallEvaluation(calculatedCriteria);
            evaluation.comments = updatedComments;
        }
        
        saveToLocalStorage();
        
        document.getElementById('editTaskModal').style.display = 'none';
        loadEmployeeTasks();
        updateEmployeePerformance();
    }
}

// تصفية مهام الموظف حسب الحالة
function filterEmployeeTasks(status) {
    const taskItems = document.querySelectorAll('#empTasksList .task-item');
    
    taskItems.forEach(item => {
        if (status === 'all' || item.getAttribute('data-status') === status) {
            item.style.display = 'block';
        } else {
            item.style.display = 'none';
        }
    });
}

// تحديث أداء الموظف
async function updateEmployeePerformance() {
    if (!systemData.currentUser) return;
    
    const employeeId = systemData.currentUser.id;
    
    try {
        // جلب تقييمات الموظف من Supabase
        const { data: employeeEvaluations, error } = await supabaseClient
            .from('evaluations')
            .select('*')
            .eq('employee_id', employeeId);
        
        if (error) {
            console.error('خطأ في جلب التقييمات:', error);
            employeeEvaluations = systemData.evaluations.filter(e => e.employee_id === employeeId);
        } else {
            // تحديث البيانات المحلية
            systemData.evaluations = systemData.evaluations.filter(e => e.employee_id !== employeeId);
            systemData.evaluations.push(...employeeEvaluations);
        }
        
        if (!employeeEvaluations || employeeEvaluations.length === 0) {
            document.getElementById('empOverallScore').textContent = '0%';
            const criteriaScoresContainer = document.getElementById('empCriteriaScores');
            if (criteriaScoresContainer) {
                criteriaScoresContainer.innerHTML = '<p class="no-data">لا توجد تقييمات مسجلة لك بعد</p>';
            }
            
            // تحديث سجل التقييمات
            const historyContainer = document.getElementById('performanceHistory');
            if (historyContainer) {
                historyContainer.innerHTML = '<p class="no-data">لا توجد تقييمات سابقة</p>';
            }
            
            // تحديث تقييمات المهام
            const tasksEvalContainer = document.getElementById('taskEvaluationsList');
            if (tasksEvalContainer) {
                tasksEvalContainer.innerHTML = '<p class="no-data">لا توجد تقييمات للمهام</p>';
            }
            
            return;
        }
        
        // حساب التقييم الشامل المرجح باستخدام معادلة عالمية
        const overallScore = calculateEmployeeWeightedEvaluation(employeeId);
        
        // تحديث النتيجة الشاملة
        document.getElementById('empOverallScore').textContent = overallScore + '%';
        
        // تحديث دائرة النتيجة
        const circle = document.getElementById('scoreCircle');
        if (circle) {
            const circumference = 2 * Math.PI * 54;
            const offset = circumference - (overallScore / 100) * circumference;
            circle.style.strokeDasharray = `${circumference} ${circumference}`;
            circle.style.strokeDashoffset = offset;
        }
        
        // تحديث تفاصيل المعايير
        const criteriaScoresContainer = document.getElementById('empCriteriaScores');
        if (criteriaScoresContainer) {
            criteriaScoresContainer.innerHTML = '';
            
            // حساب متوسطات المعايير باستخدام معادلات عالمية
            const criteriaAverages = {};
            const criteriaWeights = {};
            
            for (const criterion in evaluationCriteria) {
                criteriaAverages[criterion] = 0;
                criteriaWeights[criterion] = 0;
            }
            
            employeeEvaluations.forEach(evaluation => {
                const criteria = evaluation.criteria;
                const task = systemData.tasks.find(t => t.id === evaluation.task_id);
                const weight = task ? task.weight : 5;
                
                for (const criterion in criteria) {
                    if (criteria[criterion]) {
                        criteriaAverages[criterion] += criteria[criterion] * weight;
                        criteriaWeights[criterion] += weight;
                    }
                }
            });
            
            for (const criterion in criteriaAverages) {
                const avg = criteriaWeights[criterion] > 0 ? Math.round(criteriaAverages[criterion] / criteriaWeights[criterion]) : 0;
                const criterionName = evaluationCriteria[criterion].name;
                const weight = evaluationCriteria[criterion].weight * 100;
                
                const criterionElement = document.createElement('div');
                criterionElement.className = 'criterion-score';
                criterionElement.innerHTML = `
                    <div class="criterion-info">
                        <span class="criterion-name">${criterionName}</span>
                        <span class="criterion-weight">(الوزن: ${weight}%)</span>
                    </div>
                    <div class="score-container">
                        <span class="score-value">${avg}%</span>
                        <div class="score-bar">
                            <div class="score-fill" style="width: ${avg}%"></div>
                        </div>
                    </div>
                `;
                
                criteriaScoresContainer.appendChild(criterionElement);
            }
            
            // إنشاء رسم بياني لتطور الأداء
            createEmployeePerformanceChart(employeeEvaluations);
            
            // تحديث تقييمات المهام مع فلتر التاريخ
            updateTaskEvaluationsList(employeeId, employeeEvaluations);
            
            // تحديث سجل التقييمات
            updatePerformanceHistory(employeeEvaluations);
        }
        
    } catch (error) {
        console.error('خطأ في تحديث أداء الموظف:', error);
    }
}

// إنشاء رسم بياني لتطور أداء الموظف
function createEmployeePerformanceChart(evaluations) {
    // ترتيب التقييمات حسب التاريخ
    const sortedEvaluations = [...evaluations].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    // تجميع البيانات حسب الشهر
    const monthlyData = {};
    
    sortedEvaluations.forEach(evaluation => {
        const date = new Date(evaluation.date);
        const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
        const criteria = evaluation.criteria;
        const overall = evaluation.overall_score || calculateOverallEvaluation(criteria);
        
        if (!monthlyData[monthKey]) {
            monthlyData[monthKey] = { sum: 0, count: 0 };
        }
        
        monthlyData[monthKey].sum += overall;
        monthlyData[monthKey].count++;
    });
    
    // استخراج البيانات للرسم البياني
    const months = Object.keys(monthlyData).sort();
    const scores = months.map(month => {
        const data = monthlyData[month];
        return Math.round(data.sum / data.count);
    });
    
    // تنسيق تسميات الأشهر
    const monthLabels = months.map(month => {
        const [year, monthNum] = month.split('-');
        return `${getMonthName(parseInt(monthNum))} ${year}`;
    });
    
    // الرسم البياني
    const canvas = document.getElementById('empPerformanceChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // إذا كان هناك رسم بياني سابق، قم بتدميره أولاً
    if (window.empPerformanceChart && window.empPerformanceChart instanceof Chart) {
        window.empPerformanceChart.destroy();
        window.empPerformanceChart = null;
    }
    
    if (months.length > 0) {
        window.empPerformanceChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: monthLabels,
                datasets: [{
                    label: 'تقييم الأداء %',
                    data: scores,
                    backgroundColor: 'rgba(52, 152, 219, 0.1)',
                    borderColor: 'rgb(52, 152, 219)',
                    borderWidth: 4,
                    fill: true,
                    tension: 0.3,
                    pointBackgroundColor: 'rgb(52, 152, 219)',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 3,
                    pointRadius: 7,
                    pointHoverRadius: 12
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: {
                            display: true,
                            text: 'النسبة المئوية',
                            font: {
                                size: 16,
                                weight: 'bold'
                            }
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.1)'
                        },
                        ticks: {
                            font: {
                                size: 13
                            }
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'الشهر',
                            font: {
                                size: 16,
                                weight: 'bold'
                            }
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.1)'
                        },
                        ticks: {
                            font: {
                                size: 13
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'top',
                        rtl: true,
                        labels: {
                            font: {
                                size: 15,
                                weight: 'bold'
                            }
                        }
                    }
                },
                animation: {
                    duration: 2000,
                    easing: 'easeOutQuart'
                }
            }
        });
    }
}

// تحديث تقييمات المهام مع فلتر التاريخ
function updateTaskEvaluationsList(employeeId, evaluations) {
    const container = document.getElementById('taskEvaluationsList');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!evaluations || evaluations.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد تقييمات للمهام</p>';
        return;
    }
    
    // تطبيق فلتر التاريخ
    const dateFilter = document.getElementById('performanceDateFilter')?.value;
    let filteredEvaluations = [...evaluations];
    
    if (dateFilter && dateFilter !== 'all') {
        const today = new Date();
        filteredEvaluations = evaluations.filter(evaluation => {
            const evalDate = new Date(evaluation.date);
            
            switch (dateFilter) {
                case 'today':
                    return evalDate.toDateString() === today.toDateString();
                case 'week':
                    const weekAgo = new Date(today);
                    weekAgo.setDate(today.getDate() - 7);
                    return evalDate >= weekAgo;
                case 'month':
                    const monthAgo = new Date(today);
                    monthAgo.setMonth(today.getMonth() - 1);
                    return evalDate >= monthAgo;
                case 'year':
                    const yearAgo = new Date(today);
                    yearAgo.setFullYear(today.getFullYear() - 1);
                    return evalDate >= yearAgo;
                default:
                    return true;
            }
        });
    }
    
    if (filteredEvaluations.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد تقييمات للفترة المحددة</p>';
        return;
    }
    
    // ترتيب التقييمات من الأحدث إلى الأقدم
    const sortedEvaluations = [...filteredEvaluations].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    sortedEvaluations.forEach(evaluation => {
        const task = systemData.tasks.find(t => t.id === evaluation.task_id);
        if (!task) return;
        
        const criteria = evaluation.criteria;
        const overallScore = evaluation.overall_score || calculateOverallEvaluation(criteria);
        const comments = evaluation.comments || {};
        
        const evaluationElement = document.createElement('div');
        evaluationElement.className = 'task-evaluation-item';
        evaluationElement.innerHTML = `
            <div class="task-evaluation-header">
                <div class="task-evaluation-title">${task.title}</div>
                <div class="task-evaluation-rating">${overallScore}%</div>
            </div>
            
            <div class="task-evaluation-meta">
                <span><i class="fas fa-calendar-alt"></i> تاريخ الإنجاز: ${evaluation.date}</span>
                <span><i class="fas fa-weight-hanging"></i> وزن المهمة: ${task.weight}/10</span>
                <span><i class="fas fa-star"></i> التقييم المرجح: ${Math.round(overallScore * task.weight / 10)}</span>
            </div>
            
            <div class="task-evaluation-criteria">
                <div class="criteria-item">
                    <div class="criteria-name">الانضباط</div>
                    <div class="criteria-value">${criteria.discipline || 0}%</div>
                </div>
                <div class="criteria-item">
                    <div class="criteria-name">جودة العمل</div>
                    <div class="criteria-value">${criteria.quality || 0}%</div>
                </div>
                <div class="criteria-item">
                    <div class="criteria-name">معدل الإنجاز</div>
                    <div class="criteria-value">${criteria.achievement || 0}%</div>
                </div>
                <div class="criteria-item">
                    <div class="criteria-name">كفاءة الوقت</div>
                    <div class="criteria-value">${criteria.efficiency || 0}%</div>
                </div>
                <div class="criteria-item">
                    <div class="criteria-name">العمل مع الفريق</div>
                    <div class="criteria-value">${criteria.teamwork || 0}%</div>
                </div>
                <div class="criteria-item">
                    <div class="criteria-name">الأمانة المهنية</div>
                    <div class="criteria-value">${criteria.integrity || 0}%</div>
                </div>
            </div>
            
            <div class="task-evaluation-comments">
                <h4 class="comments-title">تفاصيل الإجابات:</h4>
                ${comments.helpComment ? `<div class="comment-item"><strong>المساعدة في المهمة:</strong> ${comments.helpComment}</div>` : ''}
                ${comments.difficultyComment ? `<div class="comment-item"><strong>الصعوبات التي واجهتها:</strong> ${comments.difficultyComment}</div>` : ''}
                ${comments.additional ? `<div class="comment-item"><strong>ملاحظات إضافية:</strong> ${comments.additional}</div>` : ''}
                ${comments.accuracy ? `<div class="comment-item"><strong>دقة الإنجاز:</strong> ${comments.accuracy}%</div>` : ''}
                ${comments.timing ? `<div class="comment-item"><strong>الالتزام بالوقت:</strong> ${comments.timing}%</div>` : ''}
                ${comments.satisfaction ? `<div class="comment-item"><strong>الرضا عن الجودة:</strong> ${comments.satisfaction}%</div>` : ''}
            </div>
        `;
        
        container.appendChild(evaluationElement);
    });
}

// تحديث سجل التقييمات
function updatePerformanceHistory(evaluations) {
    const historyContainer = document.getElementById('performanceHistory');
    if (!historyContainer) return;
    
    historyContainer.innerHTML = '';
    
    // ترتيب التقييمات من الأحدث إلى الأقدم
    const sortedEvaluations = [...evaluations].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    sortedEvaluations.forEach(evaluation => {
        const task = systemData.tasks.find(t => t.id === evaluation.task_id);
        const criteria = evaluation.criteria;
        const overallScore = evaluation.overall_score || calculateOverallEvaluation(criteria);
        
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.innerHTML = `
            <div class="history-header">
                <span class="history-date">${formatDate(evaluation.date)}</span>
                <span class="history-score">${overallScore}%</span>
                ${task ? `<span class="history-task">${task.title}</span>` : ''}
            </div>
            <div class="history-details">
                <div class="detail-row">
                    <span>الانضباط: ${criteria.discipline || 0}%</span>
                    <span>جودة العمل: ${criteria.quality || 0}%</span>
                </div>
                <div class="detail-row">
                    <span>معدل الإنجاز: ${criteria.achievement || 0}%</span>
                    <span>كفاءة الوقت: ${criteria.efficiency || 0}%</span>
                </div>
                <div class="detail-row">
                    <span>العمل مع الفريق: ${criteria.teamwork || 0}%</span>
                    <span>الأمانة المهنية: ${criteria.integrity || 0}%</span>
                </div>
            </div>
        `;
        
        historyContainer.appendChild(historyItem);
    });
}

// تحديث الوصف الوظيفي للموظف
async function updateEmployeeJobDescription() {
    if (!systemData.currentUser) return;
    
    const employeeId = systemData.currentUser.id;
    const container = document.getElementById('empJobDescriptionContainer');
    if (!container) return;
    
    try {
        // جلب الوصف الوظيفي من Supabase
        const { data: jobDesc, error } = await supabaseClient
            .from('job_descriptions')
            .select('*')
            .eq('employee_id', employeeId)
            .single();
        
        if (error || !jobDesc) {
            container.innerHTML = `
                <div class="no-data">
                    <p>لا يوجد وصف وظيفي مخصص لك حالياً</p>
                    <p>يرجى التواصل مع مديرك للحصول على وصفك الوظيفي</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = `
            <div class="emp-job-description">
                <div class="job-section">
                    <h3><i class="fas fa-briefcase"></i> المسمى الوظيفي</h3>
                    <p>${jobDesc.job_title}</p>
                </div>
                
                <div class="job-section">
                    <h3><i class="fas fa-align-left"></i> الوصف الوظيفي</h3>
                    <p>${jobDesc.description}</p>
                </div>
                
                ${jobDesc.responsibilities ? `
                <div class="job-section">
                    <h3><i class="fas fa-tasks"></i> المسؤوليات الرئيسية</h3>
                    <p>${jobDesc.responsibilities.replace(/\n/g, '<br>')}</p>
                </div>` : ''}
                
                ${jobDesc.requirements ? `
                <div class="job-section">
                    <h3><i class="fas fa-graduation-cap"></i> المتطلبات والمؤهلات</h3>
                    <p>${jobDesc.requirements.replace(/\n/g, '<br>')}</p>
                </div>` : ''}
                
                <div class="job-section">
                    <h3><i class="fas fa-info-circle"></i> معلومات التحديث</h3>
                    <p>آخر تحديث للوصف الوظيفي: ${jobDesc.last_updated}</p>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('خطأ في تحديث الوصف الوظيفي:', error);
        container.innerHTML = '<p class="error">خطأ في تحميل الوصف الوظيفي</p>';
    }
}

// تحديث صفحة التحفيزات للموظف
async function updateEmployeeMotivations() {
    if (!systemData.currentUser) return;
    
    const employeeId = systemData.currentUser.id;
    const container = document.getElementById('empMotivationsContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    try {
        // جلب إشعارات التحفيز للموظف من Supabase
        const { data: notifications, error } = await supabaseClient
            .from('notifications')
            .select('*')
            .eq('user_id', employeeId)
            .in('type', ['motivation', 'bonus'])
            .order('created_at', { ascending: false });
        
        if (error) {
            console.error('خطأ في جلب التحفيزات:', error);
            // استخدام الإشعارات المحلية
            notifications = systemData.notifications.filter(n => 
                n.user_id === employeeId && (n.type === 'motivation' || n.type === 'bonus')
            );
        }
        
        if (!notifications || notifications.length === 0) {
            container.innerHTML = `
                <div class="no-data">
                    <p>لا توجد تحفيزات مخصصة لك حالياً</p>
                    <p>استمر في العمل الجيد وسيحفزك مديرك قريباً!</p>
                </div>
            `;
            return;
        }
        
        let motivationsHTML = `
            <div class="emp-motivations-header">
                <h2><i class="fas fa-trophy"></i> سجل التحفيزات والمكافآت</h2>
                <p class="section-description">هذه التحفيزات والمكافآت التي حصلت عليها من مديرك تقديراً لجهودك وإنجازاتك.</p>
            </div>
            
            <div class="motivations-stats">
                <div class="motivation-stat">
                    <div class="stat-icon">
                        <i class="fas fa-star"></i>
                    </div>
                    <div class="stat-content">
                        <h3>${notifications.length}</h3>
                        <p>إجمالي التحفيزات</p>
                    </div>
                </div>
                
                <div class="motivation-stat">
                    <div class="stat-icon">
                        <i class="fas fa-gift"></i>
                    </div>
                    <div class="stat-content">
                        <h3>${notifications.filter(n => n.type === 'bonus').length}</h3>
                        <p>المكافآت</p>
                    </div>
                </div>
                
                <div class="motivation-stat">
                    <div class="stat-icon">
                        <i class="fas fa-comments"></i>
                    </div>
                    <div class="stat-content">
                        <h3>${notifications.filter(n => n.type === 'motivation').length}</h3>
                        <p>رسائل تحفيزية</p>
                    </div>
                </div>
            </div>
            
            <div class="motivations-quote">
                <p>"لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ وَلَئِن كَفَرْتُمْ إِنَّ عَذَابِي لَشَدِيدٌ"</p>
                <small>إبراهيم: 7</small>
            </div>
            
            <div class="motivations-list">
                <h3><i class="fas fa-list"></i> التحفيزات والمكافآت</h3>
        `;
        
        // تقسيم التحفيزات حسب النوع
        const motivationMessages = notifications.filter(n => n.type === 'motivation');
        const bonuses = notifications.filter(n => n.type === 'bonus');
        
        // عرض رسائل التحفيز
        if (motivationMessages.length > 0) {
            motivationsHTML += `
                <div class="motivation-section">
                    <h4><i class="fas fa-comments"></i> الرسائل التحفيزية</h4>
                    <div class="motivation-items">
            `;
            
            motivationMessages.forEach(notification => {
                motivationsHTML += `
                    <div class="motivation-item message-item">
                        <div class="motivation-content">
                            <h5>${notification.title}</h5>
                            <p>${notification.message}</p>
                            <div class="motivation-meta">
                                <span><i class="fas fa-calendar-alt"></i> ${formatNotificationTime(notification.created_at)}</span>
                                <span class="motivation-type">رسالة تحفيزية</span>
                            </div>
                        </div>
                    </div>
                `;
            });
            
            motivationsHTML += `
                    </div>
                </div>
            `;
        }
        
        // عرض المكافآت
        if (bonuses.length > 0) {
            motivationsHTML += `
                <div class="motivation-section">
                    <h4><i class="fas fa-gift"></i> المكافآت</h4>
                    <div class="motivation-items">
            `;
            
            bonuses.forEach(notification => {
                motivationsHTML += `
                    <div class="motivation-item bonus-item">
                        <div class="motivation-icon">
                            <i class="fas fa-gift"></i>
                        </div>
                        <div class="motivation-content">
                            <h5>${notification.title}</h5>
                            <p>${notification.message}</p>
                            <div class="motivation-meta">
                                <span><i class="fas fa-calendar-alt"></i> ${formatNotificationTime(notification.created_at)}</span>
                                <span class="motivation-type">مكافأة</span>
                            </div>
                        </div>
                    </div>
                `;
            });
            
            motivationsHTML += `
                    </div>
                </div>
            `;
        }
        
        motivationsHTML += `
            </div>
            
            <div class="motivations-advice">
                <h4><i class="fas fa-lightbulb"></i> كيف تحافظ على التحفيز؟</h4>
                <div class="advice-tips">
                    <div class="tip">
                        <i class="fas fa-check-circle"></i>
                        <p>استمر في العمل الجاد والإبداعي</p>
                    </div>
                    <div class="tip">
                        <i class="fas fa-bullseye"></i>
                        <p>ضع أهدافاً واضحة وقابلة للتحقيق</p>
                    </div>
                    <div class="tip">
                        <i class="fas fa-users"></i>
                        <p>تعاون مع زملائك وادعم فريقك</p>
                    </div>
                    <div class="tip">
                        <i class="fas fa-chart-line"></i>
                        <p>تابع تطور أدائك وحسّن من مهاراتك</p>
                    </div>
                </div>
            </div>
            
            <div class="motivations-quote-footer">
                <p>"وَلَا تَحْسَبَنَّ اللَّهَ غَافِلًا عَمَّا يَعْمَلُ الظَّالِمُونَ ۚ إِنَّمَا يُؤَخِّرُهُمْ لِيَوْمٍ تَشْخَصُ فِيهِ الْأَبْصَارُ"</p>
                <small>إبراهيم: 42</small>
            </div>
        `;
        
        container.innerHTML = motivationsHTML;
        
    } catch (error) {
        console.error('خطأ في تحديث صفحة التحفيزات:', error);
        container.innerHTML = '<p class="error">خطأ في تحميل سجل التحفيزات</p>';
    }
}

// تحديث ملف الموظف الشخصي
function updateEmployeeProfile() {
    if (!systemData.currentUser) return;
    
    const employee = systemData.currentUser;
    
    // تحديث المعلومات الأساسية
    document.getElementById('empFullName').textContent = employee.name;
    document.getElementById('empDepartment').textContent = getDepartmentName(employee.department);
    document.getElementById('empEmail').textContent = employee.email;
    document.getElementById('empJoinDate').textContent = `تاريخ الانضمام: ${employee.hire_date || '2023-01-01'}`;
    
    // تعبئة حقول التحديث
    document.getElementById('updateName').value = employee.name;
    document.getElementById('updateEmail').value = employee.email;
    
    // تحديث المعلومات الوظيفية
    document.getElementById('empPosition').textContent = employee.type === 'manager' ? 'مدير' : 'موظف';
    document.getElementById('empHireDate').textContent = employee.hire_date || '2023-01-01';
    
    // العثور على المدير
    const manager = systemData.users.find(u => u.type === 'manager');
    document.getElementById('empManager').textContent = manager ? manager.name : 'غير محدد';
    
    // تحديث الإحصائيات باستخدام معادلات عالمية
    const employeeTasks = systemData.tasks.filter(t => t.employee_id === employee.id);
    const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
    const totalTasks = employeeTasks.length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    // حساب متوسط التقييم المرجح باستخدام معادلة عالمية
    const avgRating = calculateEmployeeWeightedEvaluation(employee.id);
    
    document.getElementById('empTotalTasks').textContent = totalTasks;
    document.getElementById('empCompletionRate').textContent = completionRate + '%';
    document.getElementById('empAvgRating').textContent = avgRating + '%';
}

// تحديث بيانات الموظف الشخصية
async function updateEmployeeProfileData() {
    if (!systemData.currentUser) return;
    
    const newName = document.getElementById('updateName').value;
    const newEmail = document.getElementById('updateEmail').value;
    
    if (!newName || !newEmail) {
        alert('يرجى ملء جميع الحقول');
        return;
    }
    
    // التحقق من صحة البريد الإلكتروني
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
        alert('البريد الإلكتروني غير صالح');
        return;
    }
    
    try {
        // التحقق من عدم وجود حساب بنفس البريد الإلكتروني (باستثناء المستخدم الحالي)
        const { data: existingUsers, error: checkError } = await supabaseClient
            .from('users')
            .select('id')
            .eq('email', newEmail)
            .neq('id', systemData.currentUser.id);
        
        if (checkError) {
            console.error('خطأ في التحقق من البريد الإلكتروني:', checkError);
            alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            return;
        }
        
        if (existingUsers && existingUsers.length > 0) {
            alert('هذا البريد الإلكتروني مستخدم بالفعل من قبل مستخدم آخر');
            return;
        }
        
        // تحديث بيانات المستخدم في Supabase
        const { error: updateError } = await supabaseClient
            .from('users')
            .update({
                name: newName,
                email: newEmail
            })
            .eq('id', systemData.currentUser.id);
        
        if (updateError) {
            console.error('خطأ في تحديث بيانات المستخدم:', updateError);
            alert('خطأ في تحديث البيانات. حاول مرة أخرى.');
            return;
        }
        
        // تحديث بيانات المستخدم الحالي
        systemData.currentUser.name = newName;
        systemData.currentUser.email = newEmail;
        
        // تحديث البيانات المحلية
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].name = newName;
            systemData.users[userIndex].email = newEmail;
            saveToLocalStorage();
        }
        
        // حفظ المستخدم الحالي في التخزين المحلي
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        // تحديث العرض
        document.getElementById('empFullName').textContent = newName;
        document.getElementById('empEmail').textContent = newEmail;
        document.getElementById('employeeName').textContent = newName;
        
        alert('تم تحديث بياناتك الشخصية بنجاح!');
        
    } catch (error) {
        console.error('خطأ في تحديث بيانات الموظف:', error);
        alert('خطأ في الاتصال بالخادم. تم التحديث محلياً فقط.');
        
        // التحديث محلياً
        systemData.currentUser.name = newName;
        systemData.currentUser.email = newEmail;
        
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].name = newName;
            systemData.users[userIndex].email = newEmail;
            saveToLocalStorage();
        }
        
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        document.getElementById('empFullName').textContent = newName;
        document.getElementById('empEmail').textContent = newEmail;
        document.getElementById('employeeName').textContent = newName;
    }
}

// تغيير كلمة مرور الموظف
async function changeEmployeePassword() {
    if (!systemData.currentUser) return;
    
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    if (!currentPassword || !newPassword || !confirmPassword) {
        alert('يرجى ملء جميع الحقول');
        return;
    }
    
    // التحقق من كلمة المرور الحالية
    if (currentPassword !== systemData.currentUser.password) {
        alert('كلمة المرور الحالية غير صحيحة');
        return;
    }
    
    // التحقق من تطابق كلمتي المرور الجديدتين
    if (newPassword !== confirmPassword) {
        alert('كلمتا المرور الجديدتين غير متطابقتين');
        return;
    }
    
    try {
        // تحديث كلمة المرور في Supabase
        const { error } = await supabaseClient
            .from('users')
            .update({ password: newPassword })
            .eq('id', systemData.currentUser.id);
        
        if (error) {
            console.error('خطأ في تغيير كلمة المرور:', error);
            alert('خطأ في تغيير كلمة المرور. حاول مرة أخرى.');
            return;
        }
        
        // تحديث كلمة المرور محلياً
        systemData.currentUser.password = newPassword;
        
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].password = newPassword;
            saveToLocalStorage();
        }
        
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        // تنظيف الحقول
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        
        alert('تم تغيير كلمة المرور بنجاح!');
        
    } catch (error) {
        console.error('خطأ في تغيير كلمة المرور:', error);
        alert('خطأ في الاتصال بالخادم. تم التغيير محلياً فقط.');
        
        // التغيير محلياً
        systemData.currentUser.password = newPassword;
        
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].password = newPassword;
            saveToLocalStorage();
        }
        
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
    }
}

// تحديث صفحة التحفيز
async function updateMotivationSection() {
    const motivationContainer = document.getElementById('motivationContent');
    if (!motivationContainer) return;
    
    try {
        // جلب بيانات الموظفين
        const employees = systemData.users.filter(u => u.type === 'employee');
        
        // حساب التقييمات لكل موظف
        const employeeMotivations = employees.map(employee => {
            const employeeTasks = systemData.tasks.filter(t => t.employee_id === employee.id);
            const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
            const pendingTasks = employeeTasks.filter(t => t.status === 'pending').length;
            const employeeRating = calculateEmployeeWeightedEvaluation(employee.id);
            
            // حساب نقاط التحفيز بناءً على الأداء
            let motivationPoints = 0;
            let motivationLevel = '';
            let motivationMessage = '';
            
            if (employeeRating >= 90) {
                motivationPoints = 100;
                motivationLevel = 'متميز';
                motivationMessage = 'أداء استثنائي! تستحق الثناء والتقدير. استمر في العطاء لتصبح قدوة للآخرين.';
            } else if (employeeRating >= 80) {
                motivationPoints = 85;
                motivationLevel = 'ممتاز';
                motivationMessage = 'أداء رائع! أنت تسير في الطريق الصحيح. أبشرك أن جهدك محل تقدير واحترام.';
            } else if (employeeRating >= 70) {
                motivationPoints = 70;
                motivationLevel = 'جيد';
                motivationMessage = 'أداء جيد! هناك مجال للتحسين. استمر في التعلم والتطوير.';
            } else if (employeeRating >= 60) {
                motivationPoints = 55;
                motivationLevel = 'مقبول';
                motivationMessage = 'أداء مقبول! تحتاج إلى بذل مزيد من الجهد. ثق بنفسك وستصل للتميز.';
            } else {
                motivationPoints = 40;
                motivationLevel = 'بحاجة للتحسين';
                motivationMessage = 'هناك مجال كبير للتحسين. لا تيأس، كل بداية صعبة. اطلب المساعدة إذا احتجت.';
            }
            
            // إضافة نقاط إضافية للإنجازات
            if (completedTasks > 5) motivationPoints += 10;
            if (completedTasks > 10) motivationPoints += 15;
            if (pendingTasks === 0 && completedTasks > 0) motivationPoints += 20;
            
            // تقييد النقاط بين 0 و 100
            motivationPoints = Math.min(100, Math.max(0, motivationPoints));
            
            return {
                employee,
                rating: employeeRating,
                completedTasks,
                pendingTasks,
                motivationPoints,
                motivationLevel,
                motivationMessage
            };
        });
        
        // ترتيب الموظفين حسب نقاط التحفيز
        const sortedMotivations = employeeMotivations.sort((a, b) => b.motivationPoints - a.motivationPoints);
        
        let motivationHTML = `
            <div class="motivation-header">
                <h2><i class="fas fa-trophy"></i> لوحة التحفيز والتقدير</h2>
                <p class="section-description">هذه اللوحة تعكس جهود الموظفين وتقدم تحفيزاً إيجابياً بناءً على أدائهم. "إن الله يحب إذا عمل أحدكم عملاً أن يتقنه"</p>
            </div>
            
            <div class="motivation-stats">
                <div class="motivation-stat-card">
                    <div class="stat-icon">
                        <i class="fas fa-users"></i>
                    </div>
                    <div class="stat-content">
                        <h3>${sortedMotivations.length}</h3>
                        <p>عدد الموظفين</p>
                    </div>
                </div>
                
                <div class="motivation-stat-card">
                    <div class="stat-icon">
                        <i class="fas fa-star"></i>
                    </div>
                    <div class="stat-content">
                        <h3>${Math.round(sortedMotivations.reduce((sum, m) => sum + m.motivationPoints, 0) / sortedMotivations.length)}%</h3>
                        <p>متوسط التحفيز</p>
                    </div>
                </div>
                
                <div class="motivation-stat-card">
                    <div class="stat-icon">
                        <i class="fas fa-medal"></i>
                    </div>
                    <div class="stat-content">
                        <h3>${sortedMotivations.filter(m => m.motivationLevel === 'متميز').length}</h3>
                        <p>موظفين متميزين</p>
                    </div>
                </div>
                
                <div class="motivation-stat-card">
                    <div class="stat-icon">
                        <i class="fas fa-tasks"></i>
                    </div>
                    <div class="stat-content">
                        <h3>${sortedMotivations.reduce((sum, m) => sum + m.completedTasks, 0)}</h3>
                        <p>إجمالي المهام المنجزة</p>
                    </div>
                </div>
            </div>
            
            <div class="motivation-quote">
                <p>"وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ * وَأَنَّ سَعْيَهُ سَوْفَ يُرَىٰ * ثُمَّ يُجْزَاهُ الْجَزَاءَ الْأَوْفَىٰ"</p>
                <small>النجم: 39-41</small>
            </div>
        `;
        
        // قائمة الموظفين المتميزين (أعلى 3)
        const topPerformers = sortedMotivations.slice(0, 3);
        motivationHTML += `
            <div class="top-performers">
                <h3><i class="fas fa-crown"></i> المتصدرون هذا الشهر</h3>
                <div class="performers-list">
        `;
        
        topPerformers.forEach((motivation, index) => {
            const medalClass = index === 0 ? 'gold' : index === 1 ? 'silver' : 'bronze';
            const medalIcon = index === 0 ? 'fa-crown' : index === 1 ? 'fa-medal' : 'fa-award';
            
            motivationHTML += `
                <div class="performer-card ${medalClass}">
                    <div class="performer-medal">
                        <i class="fas ${medalIcon}"></i>
                    </div>
                    <div class="performer-info">
                        <h4>${motivation.employee.name}</h4>
                        <p class="performer-department">${getDepartmentName(motivation.employee.department)}</p>
                        <div class="performer-stats">
                            <span><i class="fas fa-star"></i> ${motivation.rating}%</span>
                            <span><i class="fas fa-tasks"></i> ${motivation.completedTasks} مهمة</span>
                        </div>
                        <p class="performer-motivation">${motivation.motivationMessage}</p>
                    </div>
                </div>
            `;
        });
        
        motivationHTML += `
                </div>
            </div>
        `;
        
        // جدول جميع الموظفين
        motivationHTML += `
            <div class="all-employees-motivation">
                <h3><i class="fas fa-list"></i> تقييم وتحفيز جميع الموظفين</h3>
                <div class="motivation-table-container">
                    <table class="motivation-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>اسم الموظف</th>
                                <th>القسم</th>
                                <th>التقييم</th>
                                <th>المهام المنجزة</th>
                                <th>نقاط التحفيز</th>
                                <th>مستوى التحفيز</th>
                                <th>رسالة تحفيزية</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
        `;
        
        sortedMotivations.forEach((motivation, index) => {
            let progressBarClass = '';
            if (motivation.motivationPoints >= 80) progressBarClass = 'excellent';
            else if (motivation.motivationPoints >= 60) progressBarClass = 'good';
            else if (motivation.motivationPoints >= 40) progressBarClass = 'average';
            else progressBarClass = 'poor';
            
            motivationHTML += `
                <tr>
                    <td>${index + 1}</td>
                    <td>${motivation.employee.name}</td>
                    <td>${getDepartmentName(motivation.employee.department)}</td>
                    <td>
                        <div class="rating-display">
                            <span class="rating-value">${motivation.rating}%</span>
                            <div class="rating-bar">
                                <div class="rating-fill" style="width: ${motivation.rating}%"></div>
                            </div>
                        </div>
                    </td>
                    <td>${motivation.completedTasks}</td>
                    <td>
                        <div class="motivation-progress">
                            <div class="progress-bar ${progressBarClass}" style="width: ${motivation.motivationPoints}%"></div>
                            <span class="progress-value">${motivation.motivationPoints}%</span>
                        </div>
                    </td>
                    <td>
                        <span class="motivation-level-badge ${motivation.motivationLevel === 'متميز' ? 'excellent' : motivation.motivationLevel === 'ممتاز' ? 'good' : 'average'}">
                            ${motivation.motivationLevel}
                        </span>
                    </td>
                    <td class="motivation-message">${motivation.motivationMessage}</td>
                    <td>
                        <button class="btn-small btn-primary" onclick="sendMotivationMessage(${motivation.employee.id})">
                            <i class="fas fa-paper-plane"></i> إرسال
                        </button>
                        <button class="btn-small btn-success" onclick="giveBonus(${motivation.employee.id})">
                            <i class="fas fa-gift"></i> مكافأة
                        </button>
                    </td>
                </tr>
            `;
        });
        
        motivationHTML += `
                        </tbody>
                    </table>
                </div>
            </div>
            
            <div class="motivation-tips">
                <h3><i class="fas fa-lightbulb"></i> نصائح للتحفيز الفعال</h3>
                <div class="tips-grid">
                    <div class="tip-card">
                        <i class="fas fa-handshake"></i>
                        <h4>التقدير العلني</h4>
                        <p>الاعتراف بإنجازات الموظفين في الاجتماعات يرفع معنوياتهم ويشجع الآخرين.</p>
                    </div>
                    <div class="tip-card">
                        <i class="fas fa-comments"></i>
                        <h4>التغذية الراجعة</h4>
                        <p>قدم ملاحظات بناءة ومحددة تساعد الموظف على معرفة نقاط القوة والتحسين.</p>
                    </div>
                    <div class="tip-card">
                        <i class="fas fa-graduation-cap"></i>
                        <h4>التطوير المهني</h4>
                        <p>وفر فرص التدريب والتطوير التي تساعد الموظف على النمو في مساره الوظيفي.</p>
                    </div>
                    <div class="tip-card">
                        <i class="fas fa-balance-scale"></i>
                        <h4>العدالة والشفافية</h4>
                        <p>كن عادلاً وشفافاً في تقييم الأداء حتى يثق الموظفون بنظام التقييم.</p>
                    </div>
                </div>
            </div>
            
            <div class="motivation-quote-footer">
                <p>"مَنْ عَمِلَ صَالِحًا مِّن ذَكَرٍ أَوْ أُنثَىٰ وَهُوَ مُؤْمِنٌ فَلَنُحْيِيَنَّهُ حَيَاةً طَيِّبَةً وَلَنَجْزِيَنَّهُمْ أَجْرَهُم بِأَحسَنِ مَا كَانُوا يَعْمَلُونَ"</p>
                <small>النحل: 97</small>
            </div>
        `;
        
        motivationContainer.innerHTML = motivationHTML;
        
    } catch (error) {
        console.error('خطأ في تحديث صفحة التحفيز:', error);
        motivationContainer.innerHTML = '<p class="error">خطأ في تحميل بيانات التحفيز</p>';
    }
}

// إرسال رسالة تحفيزية
async function sendMotivationMessage(employeeId) {
    const employee = systemData.users.find(u => u.id === employeeId);
    if (!employee) return;
    
    // فتح نافذة مخصصة
    const modalContent = document.getElementById('taskDetailsContent');
    if (!modalContent) return;
    
    modalContent.innerHTML = `
        <div class="motivation-modal">
            <div class="modal-header">
                <h3><i class="fas fa-paper-plane"></i> إرسال رسالة تحفيزية</h3>
                <p>للموظف: <strong>${employee.name}</strong></p>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="motivationMessage"><i class="fas fa-comment"></i> نص الرسالة التحفيزية:</label>
                    <textarea 
                        id="motivationMessage" 
                        rows="5" 
                        class="form-control"
                        placeholder="أكتب رسالة تحفيزية مخصصة للموظف..."
                    >أحسنت عملاً! أداؤك المتميز محل تقدير. استمر في العطاء والتميز، فأنت مثال يُحتذى به في فريقنا.</textarea>
                </div>
                <div class="form-group">
                    <label><i class="fas fa-lightbulb"></i> رسائل سريعة:</label>
                    <div class="quick-messages">
                        <button class="quick-msg-btn" onclick="setQuickMessage('أداء استثنائي! تستحق الثناء والتقدير على جهودك المتميزة.')">
                            <i class="fas fa-star"></i> تميز
                        </button>
                        <button class="quick-msg-btn" onclick="setQuickMessage('أبشرك أن جهدك محل تقدير واحترام. استمر في العطاء.')">
                            <i class="fas fa-heart"></i> تقدير
                        </button>
                        <button class="quick-msg-btn" onclick="setQuickMessage('إنجاز رائع! أثبتت كفاءة عالية في عملك.')">
                            <i class="fas fa-trophy"></i> إنجاز
                        </button>
                        <button class="quick-msg-btn" onclick="setQuickMessage('شكراً لك على تفانيك وعملك الدؤوب. أنت مصدر فخر للفريق.')">
                            <i class="fas fa-users"></i> فريق
                        </button>
                    </div>
                </div>
                <div class="motivation-preview">
                    <h4><i class="fas fa-eye"></i> معاينة الرسالة:</h4>
                    <div class="preview-box" id="messagePreview"></div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn-secondary" onclick="document.getElementById('taskDetailsModal').style.display='none'">
                    <i class="fas fa-times"></i> إلغاء
                </button>
                <button class="btn-primary" onclick="sendMotivationToEmployee(${employeeId})">
                    <i class="fas fa-paper-plane"></i> إرسال الرسالة
                </button>
            </div>
        </div>
    `;
    
    document.getElementById('taskDetailsModal').style.display = 'block';
    
    // تحديث المعاينة مباشرة
    updateMessagePreview();
    
    // إضافة حدث للتحديث التلقائي للمعاينة
    document.getElementById('motivationMessage').addEventListener('input', updateMessagePreview);
}

// تعيين رسالة سريعة
function setQuickMessage(message) {
    document.getElementById('motivationMessage').value = message;
    updateMessagePreview();
}

// تحديث معاينة الرسالة
function updateMessagePreview() {
    const message = document.getElementById('motivationMessage').value;
    const preview = document.getElementById('messagePreview');
    if (preview) {
        preview.innerHTML = `
            <div class="message-bubble">
                <div class="message-header">
                    <i class="fas fa-envelope"></i> رسالة تحفيزية
                </div>
                <div class="message-content">${message}</div>
                <div class="message-footer">
                    <small><i class="fas fa-clock"></i> ${new Date().toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</small>
                </div>
            </div>
        `;
    }
}

// إرسال الرسالة التحفيزية بعد التحسين
async function sendMotivationToEmployee(employeeId) {
    const message = document.getElementById('motivationMessage').value;
    
    if (!message.trim()) {
        alert('يرجى كتابة رسالة تحفيزية');
        return;
    }
    
    try {
        // إرسال إشعار للموظف
        await sendNotification({
            userId: employeeId,
            title: 'رسالة تحفيزية من المدير',
            message: message,
            type: 'motivation',
            link: 'empMotivations',
            read: false
        });
        
        document.getElementById('taskDetailsModal').style.display = 'none';
        
        // إشعار النجاح
        showSuccessNotification('تم إرسال الرسالة التحفيزية بنجاح!');
        
    } catch (error) {
        console.error('خطأ في إرسال الرسالة التحفيزية:', error);
        alert('خطأ في إرسال الرسالة. حاول مرة أخرى.');
    }
}

// منح مكافأة (النسخة المعدلة)
async function giveBonus(employeeId) {
    const employee = systemData.users.find(u => u.id === employeeId);
    if (!employee) return;
    
    // فتح نافذة مخصصة
    const modalContent = document.getElementById('taskDetailsContent');
    if (!modalContent) return;
    
    modalContent.innerHTML = `
        <div class="bonus-modal">
            <div class="modal-header">
                <h3><i class="fas fa-gift"></i> منح مكافأة</h3>
                <p>للموظف: <strong>${employee.name}</strong></p>
            </div>
            <div class="modal-body">
                <div class="bonus-options">
                    <div class="bonus-option-header">
                        <h4><i class="fas fa-list"></i> اختر نوع المكافأة:</h4>
                    </div>
                    
                    <div class="bonus-grid">
                        <label class="bonus-card" for="bonusType1">
                            <input type="radio" name="bonusType" id="bonusType1" value="1" checked>
                            <div class="bonus-card-content">
                                <div class="bonus-icon">
                                    <i class="fas fa-calendar-plus"></i>
                                </div>
                                <h5>يوم إجازة إضافي</h5>
                                <p>يوم إجازة مدفوع الأجر</p>
                                <span class="bonus-badge"><i class="fas fa-clock"></i> 24 ساعة</span>
                            </div>
                        </label>
                        
                        <label class="bonus-card" for="bonusType2">
                            <input type="radio" name="bonusType" id="bonusType2" value="2">
                            <div class="bonus-card-content">
                                <div class="bonus-icon">
                                    <i class="fas fa-money-bill-wave"></i>
                                </div>
                                <h5>مكافأة مالية</h5>
                                <p>مكافأة مالية تقديرية</p>
                                <span class="bonus-badge"><i class="fas fa-coins"></i> قابل للتخصيص</span>
                            </div>
                        </label>
                        
                        <label class="bonus-card" for="bonusType3">
                            <input type="radio" name="bonusType" id="bonusType3" value="3">
                            <div class="bonus-card-content">
                                <div class="bonus-icon">
                                    <i class="fas fa-award"></i>
                                </div>
                                <h5>شهادة تقدير</h5>
                                <p>شهادة تقدير رسمية</p>
                                <span class="bonus-badge"><i class="fas fa-certificate"></i> رسمية</span>
                            </div>
                        </label>
                        
                        <label class="bonus-card" for="bonusType4">
                            <input type="radio" name="bonusType" id="bonusType4" value="4">
                            <div class="bonus-card-content">
                                <div class="bonus-icon">
                                    <i class="fas fa-graduation-cap"></i>
                                </div>
                                <h5>تدريب متقدم</h5>
                                <p>فرصة تدريب وتطوير</p>
                                <span class="bonus-badge"><i class="fas fa-chart-line"></i> تطوير مهني</span>
                            </div>
                        </label>
                    </div>
                    
                    <div id="amountField" class="form-group" style="display: none;">
                        <label for="bonusAmount"><i class="fas fa-coins"></i> قيمة المكافأة المالية (درهم إماراتي)</label>
                        <div class="amount-input">
                            <input type="number" id="bonusAmount" min="100" max="10000" step="50" value="500">
                            <div class="amount-buttons">
                                <button type="button" class="amount-btn" onclick="adjustAmount(100)">+100</button>
                                <button type="button" class="amount-btn" onclick="adjustAmount(500)">+500</button>
                                <button type="button" class="amount-btn" onclick="adjustAmount(1000)">+1000</button>
                            </div>
                        </div>
                        <div class="amount-presets">
                            <span>قيم سريعة:</span>
                            <button class="preset-btn" onclick="setAmount(250)">250 درهم إماراتي</button>
                            <button class="preset-btn" onclick="setAmount(500)">500 درهم إماراتي</button>
                            <button class="preset-btn" onclick="setAmount(1000)">1,000 درهم إماراتي</button>
                            <button class="preset-btn" onclick="setAmount(2000)">2,000 درهم إماراتي</button>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label for="bonusMessage"><i class="fas fa-comment"></i> رسالة المكافأة (اختياري):</label>
                        <textarea 
                            id="bonusMessage" 
                            rows="3" 
                            class="form-control"
                            placeholder="أضف رسالة مخصصة للمكافأة..."
                        >مبروك! لقد حصلت على مكافأة تقديراً لأدائك المتميز.</textarea>
                    </div>
                    
                    <div class="bonus-summary">
                        <h4><i class="fas fa-receipt"></i> ملخص المكافأة:</h4>
                        <div class="summary-details" id="bonusSummary"></div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn-secondary" onclick="document.getElementById('taskDetailsModal').style.display='none'">
                    <i class="fas fa-times"></i> إلغاء
                </button>
                <button class="btn-success" onclick="giveBonusToEmployee(${employeeId})">
                    <i class="fas fa-gift"></i> منح المكافأة
                </button>
            </div>
        </div>
    `;
    
    document.getElementById('taskDetailsModal').style.display = 'block';
    
    // تحديث الملخص مباشرة
    updateBonusSummary();
    
    // إضافة الأحداث
    document.querySelectorAll('input[name="bonusType"]').forEach(radio => {
        radio.addEventListener('change', updateBonusSummary);
    });
    
    document.getElementById('bonusAmount').addEventListener('input', updateBonusSummary);
    document.getElementById('bonusMessage').addEventListener('input', updateBonusSummary);
}

// ضبط المبلغ
function adjustAmount(value) {
    const amountInput = document.getElementById('bonusAmount');
    const currentAmount = parseInt(amountInput.value) || 0;
    amountInput.value = currentAmount + value;
    updateBonusSummary();
}

// تعيين مبلغ محدد
function setAmount(value) {
    document.getElementById('bonusAmount').value = value;
    updateBonusSummary();
}

// تحديث ملخص المكافأة
function updateBonusSummary() {
    const bonusType = document.querySelector('input[name="bonusType"]:checked').value;
    const amountField = document.getElementById('amountField');
    const summary = document.getElementById('bonusSummary');
    
    // إظهار/إخفاء حقل المبلغ
    if (bonusType === '2') {
        amountField.style.display = 'block';
    } else {
        amountField.style.display = 'none';
    }
    
    // تحديث الملخص
    let bonusText = '';
    const message = document.getElementById('bonusMessage').value || '';
    
    switch(bonusType) {
        case '1':
            bonusText = `
                <div class="summary-item">
                    <i class="fas fa-calendar-check"></i>
                    <div>
                        <strong>يوم إجازة إضافي</strong>
                        <p>يوم إجازة مدفوع الأجر للموظف</p>
                    </div>
                </div>
            `;
            break;
        case '2':
            const amount = document.getElementById('bonusAmount').value || '500';
            bonusText = `
                <div class="summary-item">
                    <i class="fas fa-money-bill-wave"></i>
                    <div>
                        <strong>مكافأة مالية</strong>
                        <p>قيمة المكافأة: ${amount} درهم إماراتي</p>
                    </div>
                </div>
            `;
            break;
        case '3':
            bonusText = `
                <div class="summary-item">
                    <i class="fas fa-award"></i>
                    <div>
                        <strong>شهادة تقدير</strong>
                        <p>شهادة تقدير رسمية موقعة</p>
                    </div>
                </div>
            `;
            break;
        case '4':
            bonusText = `
                <div class="summary-item">
                    <i class="fas fa-graduation-cap"></i>
                    <div>
                        <strong>تدريب متقدم</strong>
                        <p>فرصة تطوير مهني وتدريب متخصص</p>
                    </div>
                </div>
            `;
            break;
    }
    
    if (message.trim()) {
        bonusText += `
            <div class="summary-item">
                <i class="fas fa-comment"></i>
                <div>
                    <strong>الرسالة المرفقة</strong>
                    <p>${message}</p>
                </div>
            </div>
        `;
    }
    
    if (summary) {
        summary.innerHTML = bonusText;
    }
}

// منح المكافأة بعد التحسين
async function giveBonusToEmployee(employeeId) {
    const bonusType = document.querySelector('input[name="bonusType"]:checked').value;
    const message = document.getElementById('bonusMessage').value || '';
    
    let bonusMessage = '';
    switch(bonusType) {
        case '1':
            bonusMessage = message || 'مبروك! لقد حصلت على يوم إجازة إضافي مكافأة على أدائك المتميز.';
            break;
        case '2':
            const amount = document.getElementById('bonusAmount').value || '500';
            bonusMessage = message || `مبروك! لقد حصلت على مكافأة مالية بقيمة ${amount} درهم إماراتي مكافأة على أدائك المتميز.`;
            break;
        case '3':
            bonusMessage = message || 'مبروك! لقد حصلت على شهادة تقدير تقديراً لأدائك المتميز وإسهاماتك القيمة.';
            break;
        case '4':
            bonusMessage = message || 'مبروك! لقد حصلت على فرصة للتدريب المتقدم مكافأة على أدائك المتميز.';
            break;
        default:
            return;
    }
    
    if (bonusMessage) {
        try {
            // إرسال إشعار للموظف
            await sendNotification({
                userId: employeeId,
                title: 'مكافأة على الأداء',
                message: bonusMessage,
                type: 'bonus',
                link: 'empMotivations',
                read: false
            });
            
            document.getElementById('taskDetailsModal').style.display = 'none';
            
            // إشعار النجاح
            showSuccessNotification('تم منح المكافأة بنجاح!');
            
        } catch (error) {
            console.error('خطأ في منح المكافأة:', error);
            alert('خطأ في منح المكافأة. حاول مرة أخرى.');
        }
    }
}

// عرض إشعار النجاح
function showSuccessNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'success-notification';
    notification.innerHTML = `
        <i class="fas fa-check-circle"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    // إظهار النافذة
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    // إخفاء النافذة بعد 3 ثوان
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// تحديث ملف المدير الشخصي
function updateManagerProfile() {
    if (!systemData.currentUser || systemData.currentUser.type !== 'manager') return;
    
    const manager = systemData.currentUser;
    
    // تحديث المعلومات الأساسية
    document.getElementById('managerFullName').textContent = manager.name;
    document.getElementById('managerDepartment').textContent = getDepartmentName(manager.department);
    document.getElementById('managerEmail').textContent = manager.email;
    document.getElementById('managerJoinDate').textContent = `تاريخ الانضمام: ${manager.hire_date || '2023-01-01'}`;
    
    // تعبئة حقول التحديث
    document.getElementById('updateManagerName').value = manager.name;
    document.getElementById('updateManagerEmail').value = manager.email;
    
    // تحديث الإحصائيات باستخدام معادلات عالمية
    const totalEmployees = systemData.users.filter(u => u.type === 'employee').length;
    const totalTasks = systemData.tasks.length;
    const completedTasks = systemData.tasks.filter(t => t.status === 'completed').length;
    const pendingTasks = totalTasks - completedTasks;
    
    document.getElementById('managerTotalEmployees').textContent = totalEmployees;
    document.getElementById('managerTotalTasks').textContent = totalTasks;
    document.getElementById('managerCompletedTasks').textContent = completedTasks;
    document.getElementById('managerPendingTasks').textContent = pendingTasks;
    
    // تحديث إعدادات النظام من التخزين المحلي
    const systemSettings = JSON.parse(localStorage.getItem('systemSettings')) || {
        notificationEnabled: true,
        autoEvaluation: true,
        reportFrequency: 'monthly'
    };
    
    document.getElementById('notificationEnabled').checked = systemSettings.notificationEnabled;
    document.getElementById('autoEvaluation').checked = systemSettings.autoEvaluation;
    document.getElementById('reportFrequency').value = systemSettings.reportFrequency;
}

// تحديث بيانات المدير الشخصية
async function updateManagerProfileData() {
    if (!systemData.currentUser || systemData.currentUser.type !== 'manager') return;
    
    const newName = document.getElementById('updateManagerName').value;
    const newEmail = document.getElementById('updateManagerEmail').value;
    
    if (!newName || !newEmail) {
        alert('يرجى ملء جميع الحقول');
        return;
    }
    
    // التحقق من صحة البريد الإلكتروني
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
        alert('البريد الإلكتروني غير صالح');
        return;
    }
    
    try {
        // التحقق من عدم وجود حساب بنفس البريد الإلكتروني (باستثناء المستخدم الحالي)
        const { data: existingUsers, error: checkError } = await supabaseClient
            .from('users')
            .select('id')
            .eq('email', newEmail)
            .neq('id', systemData.currentUser.id);
        
        if (checkError) {
            console.error('خطأ في التحقق من البريد الإلكتروني:', checkError);
            alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            return;
        }
        
        if (existingUsers && existingUsers.length > 0) {
            alert('هذا البريد الإلكتروني مستخدم بالفعل من قبل مستخدم آخر');
            return;
        }
        
        // تحديث بيانات المستخدم في Supabase
        const { error: updateError } = await supabaseClient
            .from('users')
            .update({
                name: newName,
                email: newEmail
            })
            .eq('id', systemData.currentUser.id);
        
        if (updateError) {
            console.error('خطأ في تحديث بيانات المستخدم:', updateError);
            alert('خطأ في تحديث البيانات. حاول مرة أخرى.');
            return;
        }
        
        // تحديث بيانات المستخدم الحالي
        systemData.currentUser.name = newName;
        systemData.currentUser.email = newEmail;
        
        // تحديث البيانات المحلية
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].name = newName;
            systemData.users[userIndex].email = newEmail;
            saveToLocalStorage();
        }
        
        // حفظ المستخدم الحالي في التخزين المحلي
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        // تحديث العرض
        document.getElementById('managerFullName').textContent = newName;
        document.getElementById('managerEmail').textContent = newEmail;
        document.getElementById('managerName').textContent = newName;
        
        alert('تم تحديث بياناتك الشخصية بنجاح!');
        
    } catch (error) {
        console.error('خطأ في تحديث بيانات المدير:', error);
        alert('خطأ في الاتصال بالخادم. تم التحديث محلياً فقط.');
        
        // التحديث محلياً
        systemData.currentUser.name = newName;
        systemData.currentUser.email = newEmail;
        
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].name = newName;
            systemData.users[userIndex].email = newEmail;
            saveToLocalStorage();
        }
        
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        document.getElementById('managerFullName').textContent = newName;
        document.getElementById('managerEmail').textContent = newEmail;
        document.getElementById('managerName').textContent = newName;
    }
}

// تغيير كلمة مرور المدير
async function changeManagerPassword() {
    if (!systemData.currentUser || systemData.currentUser.type !== 'manager') return;
    
    const currentPassword = document.getElementById('currentManagerPassword').value;
    const newPassword = document.getElementById('newManagerPassword').value;
    const confirmPassword = document.getElementById('confirmManagerPassword').value;
    
    if (!currentPassword || !newPassword || !confirmPassword) {
        alert('يرجى ملء جميع الحقول');
        return;
    }
    
    // التحقق من كلمة المرور الحالية
    if (currentPassword !== systemData.currentUser.password) {
        alert('كلمة المرور الحالية غير صحيحة');
        return;
    }
    
    // التحقق من تطابق كلمتي المرور الجديدتين
    if (newPassword !== confirmPassword) {
        alert('كلمتا المرور الجديدتين غير متطابقتين');
        return;
    }
    
    try {
        // تحديث كلمة المرور في Supabase
        const { error } = await supabaseClient
            .from('users')
            .update({ password: newPassword })
            .eq('id', systemData.currentUser.id);
        
        if (error) {
            console.error('خطأ في تغيير كلمة المرور:', error);
            alert('خطأ في تغيير كلمة المرور. حاول مرة أخرى.');
            return;
        }
        
        // تحديث كلمة المرور محلياً
        systemData.currentUser.password = newPassword;
        
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].password = newPassword;
            saveToLocalStorage();
        }
        
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        // تنظيف الحقول
        document.getElementById('currentManagerPassword').value = '';
        document.getElementById('newManagerPassword').value = '';
        document.getElementById('confirmManagerPassword').value = '';
        
        alert('تم تغيير كلمة المرور بنجاح!');
        
    } catch (error) {
        console.error('خطأ في تغيير كلمة المرور:', error);
        alert('خطأ في الاتصال بالخادم. تم التغيير محلياً فقط.');
        
        // التغيير محلياً
        systemData.currentUser.password = newPassword;
        
        const userIndex = systemData.users.findIndex(u => u.id === systemData.currentUser.id);
        if (userIndex !== -1) {
            systemData.users[userIndex].password = newPassword;
            saveToLocalStorage();
        }
        
        localStorage.setItem('currentUser', JSON.stringify(systemData.currentUser));
        
        document.getElementById('currentManagerPassword').value = '';
        document.getElementById('newManagerPassword').value = '';
        document.getElementById('confirmManagerPassword').value = '';
    }
}

// تحديث إعدادات النظام
async function updateSystemSettings() {
    const notificationEnabled = document.getElementById('notificationEnabled').checked;
    const autoEvaluation = document.getElementById('autoEvaluation').checked;
    const reportFrequency = document.getElementById('reportFrequency').value;
    
    try {
        // حفظ الإعدادات في التخزين المحلي
        const systemSettings = {
            notificationEnabled,
            autoEvaluation,
            reportFrequency,
            lastUpdated: new Date().toISOString()
        };
        
        localStorage.setItem('systemSettings', JSON.stringify(systemSettings));
        
        alert('تم حفظ إعدادات النظام بنجاح!');
        
    } catch (error) {
        console.error('خطأ في تحديث إعدادات النظام:', error);
        alert('خطأ في حفظ الإعدادات. حاول مرة أخرى.');
    }
}

// تحميل تقرير الموظف
function downloadEmployeeReport() {
    if (!systemData.currentUser) return;
    
    const employeeId = systemData.currentUser.id;
    const employee = systemData.currentUser;
    
    // جمع بيانات التقرير باستخدام معادلات عالمية
    const employeeTasks = systemData.tasks.filter(t => t.employee_id === employeeId);
    const completedTasks = employeeTasks.filter(t => t.status === 'completed').length;
    const pendingTasks = employeeTasks.filter(t => t.status === 'pending').length;
    
    const employeeEvaluations = systemData.evaluations.filter(e => e.employee_id === employeeId);
    const overallRating = calculateEmployeeWeightedEvaluation(employeeId);
    
    // إنشاء محتوى التقرير
    const reportContent = `
        تقرير أداء الموظف
        ====================
        
        معلومات الموظف:
        ---------------
        الاسم: ${employee.name}
        البريد الإلكتروني: ${employee.email}
        القسم: ${getDepartmentName(employee.department)}
        تاريخ الانضمام: ${employee.hire_date}
        
        إحصائيات المهام:
        ----------------
        إجمالي المهام: ${employeeTasks.length}
        المهام المكتملة: ${completedTasks}
        المهام قيد التنفيذ: ${pendingTasks}
        معدل الإنجاز: ${employeeTasks.length > 0 ? Math.round((completedTasks / employeeTasks.length) * 100) : 0}%
        
        التقييم الشامل:
        ---------------
        التقييم المرجح: ${overallRating}%
        
        تقييمات المهام:
        ----------------
        ${employeeEvaluations.map(evaluation => {
            const task = systemData.tasks.find(t => t.id === evaluation.task_id);
            const criteria = evaluation.criteria;
            const overall = evaluation.overall_score || calculateOverallEvaluation(criteria);
            const comments = evaluation.comments || {};
            
            return `
        المهمة: ${task ? task.title : 'غير معروف'}
        تاريخ الإنجاز: ${evaluation.date}
        التقييم: ${overall}%
        الانضباط: ${criteria.discipline}%
        جودة العمل: ${criteria.quality}%
        معدل الإنجاز: ${criteria.achievement}%
        كفاءة الوقت: ${criteria.efficiency}%
        العمل مع الفريق: ${criteria.teamwork}%
        الأمانة المهنية: ${criteria.integrity}%
        ${comments.help ? `المساعدة: ${comments.help}` : ''}
        ${comments.difficulty ? `الصعوبات: ${comments.difficulty}` : ''}
        ${comments.additional ? `ملاحظات: ${comments.additional}` : ''}
        --------------------
        `;
        }).join('')}
        
        ملخص الأداء:
        -------------
        متوسط جودة العمل: ${calculateEmployeeAverageCriterion(employeeId, 'quality')}%
        معدل الالتزام بالوقت: ${calculateTimeAdherence(employeeId)}%
        درجة التعاون: ${calculateEmployeeAverageCriterion(employeeId, 'teamwork')}%
        
        تاريخ إنشاء التقرير: ${new Date().toLocaleDateString('ar-SA')}
    `;
    
    // إنشاء ملف وتنزيله
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `تقرير_أداء_${employee.name}_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    alert('تم تحميل تقرير أدائك بنجاح!');
}

// إكمال المهمة (الطريقة القديمة)
async function completeTask(taskId) {
    const task = systemData.tasks.find(t => t.id === taskId);
    
    if (!task) {
        alert('المهمة غير موجودة');
        return;
    }
    
    // استخدام القيم المخزنة في المهمة لتقييمها
    if (!task.criteria_values) {
        alert('لا توجد معايير تقييم محددة لهذه المهمة');
        return;
    }
    
    const criteriaValues = task.criteria_values;
    
    try {
        // تحديث حالة المهمة في Supabase
        const { error: taskError } = await supabaseClient
            .from('tasks')
            .update({
                status: 'completed',
                completion_date: new Date().toISOString().split('T')[0]
            })
            .eq('id', taskId);
        
        if (taskError) {
            console.error('خطأ في تحديث المهمة:', taskError);
            throw taskError;
        }
        
        // إضافة التقييم في Supabase
        const newEvaluation = {
            employee_id: systemData.currentUser.id,
            date: new Date().toISOString().split('T')[0],
            criteria: criteriaValues,
            task_id: taskId,
            calculated: true,
            overall_score: calculateOverallEvaluation(criteriaValues)
        };
        
        const { error: evaluationsError } = await supabaseClient
            .from('evaluations')
            .insert([newEvaluation]);
        
        if (evaluationsError) {
            console.error('خطأ في إضافة التقييم:', evaluationsError);
            throw evaluationsError;
        }
        
        // تحديث البيانات المحلية
        task.status = 'completed';
        task.completion_date = new Date().toISOString().split('T')[0];
        
        const evaluationWithId = {
            id: systemData.evaluations.length + 1,
            ...newEvaluation
        };
        systemData.evaluations.push(evaluationWithId);
        
        saveToLocalStorage();
        
        // إعادة تحميل المهام
        await loadEmployeeTasks();
        
        // تحديث لوحة التحكم
        updateEmployeeDashboard();
        
        alert('تم تحديث حالة المهمة إلى مكتملة! تم حساب التقييم تلقائياً.');
        
    } catch (error) {
        console.error('خطأ في إكمال المهمة:', error);
        alert('خطأ في حفظ البيانات. تم الحفظ محلياً فقط.');
        
        // الحفظ محلياً
        task.status = 'completed';
        task.completion_date = new Date().toISOString().split('T')[0];
        
        const newEvaluation = {
            id: systemData.evaluations.length + 1,
            employee_id: systemData.currentUser.id,
            date: new Date().toISOString().split('T')[0],
            criteria: criteriaValues,
            task_id: taskId,
            calculated: true,
            overall_score: calculateOverallEvaluation(criteriaValues)
        };
        
        systemData.evaluations.push(newEvaluation);
        saveToLocalStorage();
        
        loadEmployeeTasks();
        updateEmployeeDashboard();
    }
}

// عرض تفاصيل المهمة
async function viewTaskDetails(taskId) {
    const task = systemData.tasks.find(t => t.id === taskId);
    
    if (!task) {
        alert('المهمة غير موجودة');
        return;
    }
    
    const employeeId = task.employee_id;
    const employee = systemData.users.find(u => u.id === employeeId);
    
    const modalContent = document.getElementById('taskDetailsContent');
    if (!modalContent) return;
    
    // حساب التقييم التقديري إذا كانت المهمة لم تكمل بعد
    let evaluationHTML = '';
    const criteriaValues = task.criteria_values;
    
    if (criteriaValues && task.status !== 'completed') {
        const estimatedScore = calculateOverallEvaluation(criteriaValues);
        evaluationHTML = `
            <div class="detail-item">
                <strong>التقييم التقديري عند الإنجاز:</strong> ${estimatedScore}%
            </div>
            <div class="detail-item">
                <strong>تفاصيل المعايير:</strong>
                <ul>
                    <li>الانضباط: ${criteriaValues.discipline}%</li>
                    <li>جودة العمل: ${criteriaValues.quality}%</li>
                    <li>معدل الإنجاز: ${criteriaValues.achievement}%</li>
                    <li>كفاءة الوقت: ${criteriaValues.efficiency}%</li>
                    <li>العمل مع الفريق: ${criteriaValues.teamwork}%</li>
                    <li>الأمانة المهنية: ${criteriaValues.integrity}%</li>
                </ul>
            </div>
        `;
    }
    
    modalContent.innerHTML = `
        <div class="task-details">
            <h3>${task.title}</h3>
            <div class="detail-item">
                <strong>الموظف المسؤول:</strong> ${employee ? employee.name : 'غير معروف'}
            </div>
            <div class="detail-item">
                <strong>وصف المهمة:</strong>
                <p>${task.description}</p>
            </div>
            <div class="detail-row">
                <div class="detail-item">
                    <strong>تاريخ الإضافة:</strong> ${task.created_date}
                </div>
                <div class="detail-item">
                    <strong>موعد التسليم:</strong> ${task.deadline}
                </div>
            </div>
            <div class="detail-row">
                <div class="detail-item">
                    <strong>الأولوية:</strong> <span class="priority-badge priority-${task.priority}">${getPriorityName(task.priority)}</span>
                </div>
                <div class="detail-item">
                    <strong>الوزن:</strong> ${task.weight}/10
                </div>
            </div>
            <div class="detail-item">
                <strong>الحالة:</strong> <span class="status-badge ${task.status}">${getStatusName(task.status)}</span>
            </div>
            ${task.completion_date ? 
                `<div class="detail-item">
                    <strong>تاريخ الإكمال:</strong> ${task.completion_date}
                </div>` : ''
            }
            ${evaluationHTML}
        </div>
    `;
    
    document.getElementById('taskDetailsModal').style.display = 'block';
}

// عرض مهام موظف محدد (للمدير)
async function viewEmployeeTasks(employeeId) {
    const employee = systemData.users.find(u => u.id === employeeId);
    
    try {
        // جلب مهام الموظف من Supabase
        const { data: tasks, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('employee_id', employeeId);
        
        if (error) {
            console.error('خطأ في جلب مهام الموظف:', error);
            tasks = systemData.tasks.filter(t => t.employee_id === employeeId);
        }
        
        const modalContent = document.getElementById('taskDetailsContent');
        if (!modalContent) return;
        
        let tasksHTML = '';
        
        if (!tasks || tasks.length === 0) {
            tasksHTML = '<p class="no-data">لا توجد مهام لهذا الموظف</p>';
        } else {
            tasksHTML = `<h3>مهام الموظف: ${employee.name}</h3>`;
            
            tasks.forEach(task => {
                const criteriaValues = task.criteria_values;
                tasksHTML += `
                    <div class="task-item">
                        <div class="task-header">
                            <div class="task-title">${task.title}</div>
                            <div class="task-priority priority-${task.priority}">${getPriorityName(task.priority)}</div>
                        </div>
                        <div class="task-body">
                            <p>${task.description}</p>
                            <div class="task-meta">
                                <span>الحالة: ${getStatusName(task.status)}</span>
                                <span>موعد التسليم: ${task.deadline}</span>
                                ${criteriaValues ? `<span>التقييم التقديري: ${calculateOverallEvaluation(criteriaValues)}%</span>` : ''}
                            </div>
                        </div>
                    </div>
                `;
            });
        }
        
        modalContent.innerHTML = tasksHTML;
        document.getElementById('taskDetailsModal').style.display = 'block';
        
    } catch (error) {
        console.error('خطأ في عرض مهام الموظف:', error);
        alert('خطأ في عرض مهام الموظف.');
    }
}

// تقييم موظف (للمدير)
function evaluateEmployee(employeeId) {
    const employee = systemData.users.find(u => u.id === employeeId);
    const latestEvaluation = systemData.evaluations
        .filter(e => e.employee_id === employeeId)
        .sort((a, b) => new Date(b.date) - new Date(a.date))[0];
    
    // إنشاء نموذج التقييم
    const evaluationForm = document.getElementById('evaluationForm');
    if (!evaluationForm) return;
    
    let formHTML = `
        <h3>تقييم أداء الموظف: ${employee.name}</h3>
        <p class="form-description">يرجى تقييم الموظف بناءً على المعايير التالية (من 0 إلى 100):</p>
    `;
    
    // إضافة حقول لكل معيار
    for (const criterion in evaluationCriteria) {
        const criterionName = evaluationCriteria[criterion].name;
        const weight = evaluationCriteria[criterion].weight * 100;
        const currentValue = latestEvaluation ? latestEvaluation.criteria[criterion] : 50;
        
        formHTML += `
            <div class="form-group">
                <label for="${criterion}">${criterionName} (الوزن: ${weight}%)</label>
                <div class="slider-container">
                    <input type="range" id="${criterion}" min="0" max="100" value="${currentValue}" class="criteria-slider">
                    <span id="${criterion}Value">${currentValue}%</span>
                </div>
            </div>
        `;
    }
    
    formHTML += `
        <div class="form-group">
            <label for="evalComments">ملاحظات إضافية</label>
            <textarea id="evalComments" rows="3" placeholder="أدخل أي ملاحظات إضافية حول أداء الموظف..."></textarea>
        </div>
        <button id="saveEvaluationBtn" class="btn-primary" onclick="saveEvaluation(${employeeId})">حفظ التقييم</button>
    `;
    
    evaluationForm.innerHTML = formHTML;
    
    // إضافة مستمعي الأحداث لمزالج التقييم
    document.querySelectorAll('.criteria-slider').forEach(slider => {
        slider.addEventListener('input', function() {
            const valueElement = document.getElementById(this.id + 'Value');
            if (valueElement) {
                valueElement.textContent = this.value + '%';
            }
        });
    });
    
    // عرض النافذة المنبثقة
    document.getElementById('evaluationModal').style.display = 'block';
}

// حفظ تقييم الموظف
async function saveEvaluation(employeeId) {
    // جمع قيم التقييم
    const criteria = {};
    let isValid = true;
    
    for (const criterion in evaluationCriteria) {
        const slider = document.getElementById(criterion);
        if (!slider) {
            alert('حدث خطأ في نموذج التقييم');
            return;
        }
        const value = parseInt(slider.value);
        
        // التحقق من صحة القيمة
        if (isNaN(value) || value < 0 || value > 100) {
            isValid = false;
            break;
        }
        
        criteria[criterion] = value;
    }
    
    if (!isValid) {
        alert('يرجى إدخال قيم صحيحة للتقييم (من 0 إلى 100)');
        return;
    }
    
    try {
        // إنشاء تقييم جديد في Supabase
        const newEvaluation = {
            employee_id: employeeId,
            date: new Date().toISOString().split('T')[0],
            criteria: criteria,
            task_id: null,
            calculated: false,
            overall_score: calculateOverallEvaluation(criteria),
            comments: {
                additional: document.getElementById('evalComments')?.value || ''
            }
        };
        
        const { data: insertedEvaluation, error } = await supabaseClient
            .from('evaluations')
            .insert([newEvaluation])
            .select();
        
        if (error) {
            console.error('خطأ في حفظ التقييم:', error);
            alert('خطأ في حفظ التقييم. حاول مرة أخرى.');
            return;
        }
        
        // تحديث البيانات المحلية
        if (insertedEvaluation && insertedEvaluation.length > 0) {
            systemData.evaluations.push(insertedEvaluation[0]);
            saveToLocalStorage();
        }
        
        // إغلاق النافذة المنبثقة
        document.getElementById('evaluationModal').style.display = 'none';
        
        // تحديث الجداول
        await updateEmployeesTable();
        
        alert('تم حفظ التقييم بنجاح!');
        
    } catch (error) {
        console.error('خطأ في حفظ التقييم:', error);
        alert('خطأ في الاتصال بالخادم. تم الحفظ محلياً.');
        
        // الحفظ محلياً
        const newEvaluation = {
            id: systemData.evaluations.length + 1,
            employee_id: employeeId,
            date: new Date().toISOString().split('T')[0],
            criteria: criteria,
            task_id: null,
            calculated: false,
            overall_score: calculateOverallEvaluation(criteria),
            comments: {
                additional: document.getElementById('evalComments')?.value || ''
            }
        };
        
        systemData.evaluations.push(newEvaluation);
        saveToLocalStorage();
        
        document.getElementById('evaluationModal').style.display = 'none';
        updateEmployeesTable();
    }
}

// إظهار نافذة إضافة موظف
function showAddEmployeeModal() {
    const modalContent = document.getElementById('addEmployeeForm');
    if (!modalContent) return;
    
    modalContent.innerHTML = `
        <div class="add-employee-form">
            <h3>إضافة موظف جديد</h3>
            <p class="form-description">ملاحظة: هذه الوظيفة مخصصة لإضافة موظفين من قبل المدير فقط. للموظفين الجدد، يرجى استخدام صفحة التسجيل.</p>
            
            <div class="form-group">
                <label for="newEmployeeName"><i class="fas fa-user"></i> اسم الموظف</label>
                <input type="text" id="newEmployeeName" placeholder="اسم الموظف الكامل">
            </div>
            
            <div class="form-group">
                <label for="newEmployeeEmail"><i class="fas fa-envelope"></i> البريد الإلكتروني</label>
                <input type="email" id="newEmployeeEmail" placeholder="employee@haier-innovation.com">
            </div>
            
            <div class="form-group">
                <label for="newEmployeePassword"><i class="fas fa-lock"></i> كلمة المرور الافتراضية</label>
                <div class="password-input-container">
                    <input type="password" id="newEmployeePassword" value="123456">
                    <button type="button" class="password-toggle" id="toggleNewEmployeePassword">
                        <i class="fas fa-eye"></i>
                    </button>
                </div>
                <small>سيتم مطالبة الموظف بتغيير كلمة المرور عند أول دخول</small>
            </div>
            
            <div class="form-group">
                <label for="newEmployeeDepartment"><i class="fas fa-building"></i> القسم</label>
                <select id="newEmployeeDepartment">
                    <option value="hr">الموارد البشرية</option>
                    <option value="training">التدريب</option>
                    <option value="consulting">الاستشارات</option>
                    <option value="marketing">التسويق</option>
                    <option value="finance">المالية</option>
                </select>
            </div>
            
            <button id="confirmAddEmployeeBtn" class="btn-primary">إضافة الموظف</button>
        </div>
    `;
    
    document.getElementById('addEmployeeModal').style.display = 'block';
    
    // إضافة حدث للزر
    document.getElementById('confirmAddEmployeeBtn').addEventListener('click', function() {
        addNewEmployee();
    });
    
    // إضافة حدث لعرض/إخفاء كلمة المرور
    document.getElementById('toggleNewEmployeePassword').addEventListener('click', function() {
        const passwordInput = document.getElementById('newEmployeePassword');
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            this.innerHTML = '<i class="fas fa-eye-slash"></i>';
        } else {
            passwordInput.type = 'password';
            this.innerHTML = '<i class="fas fa-eye"></i>';
        }
    });
}

// إضافة موظف جديد
async function addNewEmployee() {
    const name = document.getElementById('newEmployeeName').value;
    const email = document.getElementById('newEmployeeEmail').value;
    const password = document.getElementById('newEmployeePassword').value;
    const department = document.getElementById('newEmployeeDepartment').value;
    
    if (!name || !email || !password) {
        alert('يرجى ملء جميع الحقول الإلزامية');
        return;
    }
    
    // التحقق من صحة البريد الإلكتروني
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        alert('البريد الإلكتروني غير صالح');
        return;
    }
    
    try {
        // التحقق من عدم وجود حساب بنفس البريد الإلكتروني
        const { data: existingUsers, error: checkError } = await supabaseClient
            .from('users')
            .select('id')
            .eq('email', email);
        
        if (checkError) {
            console.error('خطأ في التحقق من البريد الإلكتروني:', checkError);
            alert('خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            return;
        }
        
        if (existingUsers && existingUsers.length > 0) {
            alert('هذا البريد الإلكتروني مستخدم بالفعل');
            return;
        }
        
        // إنشاء حساب جديد للموظف
        const newUser = {
            name: name,
            email: email,
            password: password,
            type: 'employee',
            department: department,
            hire_date: new Date().toISOString().split('T')[0]
        };
        
        // إدراج المستخدم في Supabase
        const { data: insertedUser, error: insertError } = await supabaseClient
            .from('users')
            .insert([newUser])
            .select();
        
        if (insertError) {
            console.error('خطأ في إضافة الموظف:', insertError);
            alert('خطأ في إضافة الموظف. حاول مرة أخرى.');
            return;
        }
        
        // تحديث البيانات المحلية
        if (insertedUser && insertedUser.length > 0) {
            const userWithId = {
                id: insertedUser[0].id,
                ...newUser
            };
            
            systemData.users.push(userWithId);
            saveToLocalStorage();
        }
        
        // إغلاق النافذة المنبثقة
        document.getElementById('addEmployeeModal').style.display = 'none';
        
        // تحديث الجداول
        await updateEmployeesTable();
        updateEmployeeSelectLists();
        
        alert('تم إضافة الموظف بنجاح!');
        
    } catch (error) {
        console.error('خطأ في إضافة الموظف:', error);
        alert('خطأ في الاتصال بالخادم. تمت الإضافة محلياً.');
        
        // الإضافة محلياً
        const newUser = {
            id: systemData.users.length + 1,
            name: name,
            email: email,
            password: password,
            type: 'employee',
            department: department,
            hire_date: new Date().toISOString().split('T')[0]
        };
        
        systemData.users.push(newUser);
        saveToLocalStorage();
        
        document.getElementById('addEmployeeModal').style.display = 'none';
        updateEmployeesTable();
        updateEmployeeSelectLists();
    }
}

// تحميل الإعلانات
async function loadAnnouncements() {
    const announcementsList = document.getElementById('announcementsList');
    if (!announcementsList) return;
    
    announcementsList.innerHTML = '';
    
    try {
        // جلب الإعلانات من Supabase
        const { data: announcements, error } = await supabaseClient
            .from('announcements')
            .select('*')
            .order('date', { ascending: false });
        
        if (error) {
            console.error('خطأ في جلب الإعلانات:', error);
            announcements = systemData.announcements;
        } else {
            systemData.announcements = announcements || [];
        }
        
        if (!announcements || announcements.length === 0) {
            announcementsList.innerHTML = '<p class="no-data">لا توجد إعلانات منشورة</p>';
            return;
        }
        
        announcements.forEach(announcement => {
            const announcementElement = document.createElement('div');
            announcementElement.className = 'announcement-item';
            announcementElement.innerHTML = `
                <h4>${announcement.title}</h4>
                <p>${announcement.content}</p>
                <div class="announcement-meta">
                    <span><i class="fas fa-calendar-alt"></i> ${announcement.date}</span>
                    <span><i class="fas fa-user"></i> ${announcement.author}</span>
                    <button class="btn-small btn-danger" onclick="deleteAnnouncement(${announcement.id})">
                        <i class="fas fa-trash"></i> حذف
                    </button>
                </div>
            `;
            
            announcementsList.appendChild(announcementElement);
        });
        
    } catch (error) {
        console.error('خطأ في تحميل الإعلانات:', error);
        announcementsList.innerHTML = '<p class="error">خطأ في تحميل الإعلانات</p>';
    }
}

// تحميل الإعلانات للموظف
async function loadEmployeeAnnouncements() {
    const employeeAnnouncements = document.getElementById('employeeAnnouncements');
    if (!employeeAnnouncements) return;
    
    employeeAnnouncements.innerHTML = '';
    
    try {
        // جلب الإعلانات من Supabase
        const { data: announcements, error } = await supabaseClient
            .from('announcements')
            .select('*')
            .order('date', { ascending: false });
        
        if (error) {
            console.error('خطأ في جلب الإعلانات:', error);
            announcements = systemData.announcements;
        }
        
        if (!announcements || announcements.length === 0) {
            employeeAnnouncements.innerHTML = '<p class="no-data">لا توجد إعلانات حالياً</p>';
            return;
        }
        
        // عرض جميع الإعلانات مرتبة من الأحدث إلى الأقدم
        const sortedAnnouncements = [...announcements]
            .sort((a, b) => new Date(b.date) - new Date(a.date));
        
        sortedAnnouncements.forEach(announcement => {
            const announcementElement = document.createElement('div');
            announcementElement.className = 'announcement-item';
            announcementElement.innerHTML = `
                <div class="announcement-header">
                    <h4>${announcement.title}</h4>
                    <span class="announcement-date">${announcement.date}</span>
                </div>
                <p>${announcement.content}</p>
                <div class="announcement-footer">
                    <span><i class="fas fa-user"></i> ${announcement.author}</span>
                </div>
            `;
            
            employeeAnnouncements.appendChild(announcementElement);
        });
        
    } catch (error) {
        console.error('خطأ في تحميل الإعلانات:', error);
        employeeAnnouncements.innerHTML = '<p class="error">خطأ في تحميل الإعلانات</p>';
    }
}

// إضافة إعلان جديد
async function addAnnouncement() {
    const title = document.getElementById('announcementTitle').value;
    const content = document.getElementById('announcementContent').value;
    
    if (!title || !content) {
        alert('يرجى ملء جميع الحقول');
        return;
    }
    
    try {
        // إضافة إعلان جديد في Supabase
        const newAnnouncement = {
            title: title,
            content: content,
            date: new Date().toISOString().split('T')[0],
            author: systemData.currentUser.name
        };
        
        const { data: insertedAnnouncement, error } = await supabaseClient
            .from('announcements')
            .insert([newAnnouncement])
            .select();
        
        if (error) {
            console.error('خطأ في إضافة الإعلان:', error);
            alert('خطأ في إضافة الإعلان. حاول مرة أخرى.');
            return;
        }
        
        // تحديث البيانات المحلية
        if (insertedAnnouncement && insertedAnnouncement.length > 0) {
            systemData.announcements.push(insertedAnnouncement[0]);
            saveToLocalStorage();
            
            // إرسال إشعار لجميع الموظفين
            const employees = systemData.users.filter(u => u.type === 'employee');
            for (const employee of employees) {
                await sendNotification({
                    userId: employee.id,
                    title: 'إعلان جديد',
                    message: `إعلان جديد: ${title}`,
                    type: 'announcement',
                    link: 'empAnnouncements',
                    read: false
                });
            }
        }
        
        // تنظيف النموذج
        document.getElementById('announcementTitle').value = '';
        document.getElementById('announcementContent').value = '';
        
        // تحديث العرض
        await loadAnnouncements();
        
        alert('تم نشر الإعلان بنجاح!');
        
    } catch (error) {
        console.error('خطأ في إضافة الإعلان:', error);
        alert('خطأ في الاتصال بالخادم. تمت الإضافة محلياً.');
        
        // الإضافة محلياً
        const newAnnouncement = {
            id: systemData.announcements.length + 1,
            title: title,
            content: content,
            date: new Date().toISOString().split('T')[0],
            author: systemData.currentUser.name
        };
        
        systemData.announcements.push(newAnnouncement);
        saveToLocalStorage();
        
        // إرسال إشعارات محلية
        const employees = systemData.users.filter(u => u.type === 'employee');
        employees.forEach(employee => {
            addLocalNotification({
                userId: employee.id,
                title: 'إعلان جديد',
                message: `إعلان جديد: ${title}`,
                type: 'announcement',
                read: false
            });
        });
        
        document.getElementById('announcementTitle').value = '';
        document.getElementById('announcementContent').value = '';
        
        loadAnnouncements();
    }
}

// حذف إعلان
async function deleteAnnouncement(announcementId) {
    if (confirm('هل أنت متأكد من حذف هذا الإعلان؟')) {
        try {
            // حذف الإعلان من Supabase
            const { error } = await supabaseClient
                .from('announcements')
                .delete()
                .eq('id', announcementId);
            
            if (error) {
                console.error('خطأ في حذف الإعلان:', error);
                alert('خطأ في حذف الإعلان. حاول مرة أخرى.');
                return;
            }
            
            // حذف الإعلان محلياً
            const index = systemData.announcements.findIndex(a => a.id === announcementId);
            if (index !== -1) {
                systemData.announcements.splice(index, 1);
                saveToLocalStorage();
            }
            
            await loadAnnouncements();
            alert('تم حذف الإعلان بنجاح!');
            
        } catch (error) {
            console.error('خطأ في حذف الإعلان:', error);
            alert('خطأ في الاتصال بالخادم. تم الحذف محلياً فقط.');
            
            // الحذف محلياً
            const index = systemData.announcements.findIndex(a => a.id === announcementId);
            if (index !== -1) {
                systemData.announcements.splice(index, 1);
                saveToLocalStorage();
                loadAnnouncements();
                alert('تم حذف الإعلان محلياً!');
            }
        }
    }
}

// إدارة الإشعارات
async function loadNotifications(userType) {
    const notificationListId = userType === 'manager' ? 'managerNotificationsList' : 'employeeNotificationsList';
    const notificationCountId = userType === 'manager' ? 'managerNotificationCount' : 'employeeNotificationCount';
    
    const notificationList = document.getElementById(notificationListId);
    const notificationCount = document.getElementById(notificationCountId);
    
    if (!notificationList || !notificationCount) return;
    
    try {
        // جلب الإشعارات من Supabase
        const { data: notifications, error } = await supabaseClient
            .from('notifications')
            .select('*')
            .eq('user_id', systemData.currentUser.id)
            .order('created_at', { ascending: false });
        
        if (error) {
            console.error('خطأ في جلب الإشعارات:', error);
            // استخدام الإشعارات المحلية
            notifications = systemData.notifications.filter(n => n.user_id === systemData.currentUser.id);
        } else {
            // تحديث البيانات المحلية
            systemData.notifications = systemData.notifications.filter(n => n.user_id !== systemData.currentUser.id);
            systemData.notifications.push(...notifications);
        }
        
        notificationList.innerHTML = '';
        
        if (!notifications || notifications.length === 0) {
            notificationList.innerHTML = '<p class="no-data">لا توجد إشعارات</p>';
            notificationCount.textContent = '0';
            notificationCount.style.display = 'none';
            return;
        }
        
        // حساب الإشعارات غير المقروءة
        const unreadCount = notifications.filter(n => !n.read).length;
        notificationCount.textContent = unreadCount;
        notificationCount.style.display = unreadCount > 0 ? 'flex' : 'none';
        
        // عرض الإشعارات مع تقطيع النصوص الطويلة
        notifications.forEach(notification => {
            const notificationElement = document.createElement('div');
            notificationElement.className = `notification-item ${notification.read ? '' : 'unread'}`;
            notificationElement.setAttribute('data-id', notification.id);
            
            // تقطيع النص إذا كان طويلاً
            let message = notification.message;
            if (message.length > 100) {
                message = message.substring(0, 100) + '...';
            }
            
            notificationElement.innerHTML = `
                <div class="notification-header">
                    <div class="notification-title">${notification.title}</div>
                    ${!notification.read ? '<span class="unread-dot"></span>' : ''}
                </div>
                <div class="notification-message">${message}</div>
                <div class="notification-time">${formatNotificationTime(notification.created_at)}</div>
                ${notification.link ? `<div class="notification-link" data-link="${notification.link}">عرض التفاصيل</div>` : ''}
            `;
            
            notificationElement.addEventListener('click', function() {
                markNotificationAsRead(notification.id);
                
                // إذا كان هناك رابط، قم بالانتقال للقسم المناسب
                if (notification.link) {
                    const link = notification.link;
                    if (userType === 'manager') {
                        showManagerSection(link);
                        document.getElementById('managerNotifications').classList.remove('show');
                    } else {
                        showEmployeeSection(link);
                        document.getElementById('employeeNotifications').classList.remove('show');
                    }
                }
            });
            
            notificationList.appendChild(notificationElement);
        });
        
    } catch (error) {
        console.error('خطأ في تحميل الإشعارات:', error);
        notificationList.innerHTML = '<p class="error">خطأ في تحميل الإشعارات</p>';
    }
}

// إرسال إشعار
async function sendNotification(notificationData) {
    try {
        // إضافة الإشعار في Supabase
        const { data: insertedNotification, error } = await supabaseClient
            .from('notifications')
            .insert([{
                user_id: notificationData.userId,
                title: notificationData.title,
                message: notificationData.message,
                type: notificationData.type,
                link: notificationData.link,
                read: false,
                created_at: new Date().toISOString()
            }])
            .select();
        
        if (error) {
            console.error('خطأ في إرسال الإشعار:', error);
            // إضافة الإشعار محلياً
            addLocalNotification(notificationData);
            return;
        }
        
        if (insertedNotification && insertedNotification.length > 0) {
            systemData.notifications.push(insertedNotification[0]);
        }
        
    } catch (error) {
        console.error('خطأ في إرسال الإشعار:', error);
        addLocalNotification(notificationData);
    }
}

// إضافة إشعار محلي
function addLocalNotification(notificationData) {
    const newNotification = {
        id: systemData.notifications.length + 1,
        user_id: notificationData.userId,
        title: notificationData.title,
        message: notificationData.message,
        type: notificationData.type,
        link: notificationData.link,
        read: false,
        created_at: new Date().toISOString()
    };
    
    systemData.notifications.push(newNotification);
    saveToLocalStorage();
}

// تعيين الإشعار كمقروء
async function markNotificationAsRead(notificationId) {
    try {
        // تحديث حالة الإشعار في Supabase
        const { error } = await supabaseClient
            .from('notifications')
            .update({ read: true })
            .eq('id', notificationId);
        
        if (error) {
            console.error('خطأ في تحديث الإشعار:', error);
        }
        
        // تحديث البيانات المحلية
        const notification = systemData.notifications.find(n => n.id === notificationId);
        if (notification) {
            notification.read = true;
            saveToLocalStorage();
        }
        
        // تحديث العرض
        const userType = systemData.currentUser.type;
        await loadNotifications(userType);
        
    } catch (error) {
        console.error('خطأ في تعيين الإشعار كمقروء:', error);
        
        // تحديث محلياً
        const notification = systemData.notifications.find(n => n.id === notificationId);
        if (notification) {
            notification.read = true;
            saveToLocalStorage();
            
            const userType = systemData.currentUser.type;
            loadNotifications(userType);
        }
    }
}

// تعيين جميع الإشعارات كمقروءة
async function markAllNotificationsAsRead() {
    try {
        const userType = systemData.currentUser.type;
        const userId = systemData.currentUser.id;
        
        // تحديث جميع الإشعارات في Supabase
        const { error } = await supabaseClient
            .from('notifications')
            .update({ read: true })
            .eq('user_id', userId)
            .eq('read', false);
        
        if (error) {
            console.error('خطأ في تحديث جميع الإشعارات:', error);
        }
        
        // تحديث البيانات المحلية
        systemData.notifications.forEach(notification => {
            if (notification.user_id === userId) {
                notification.read = true;
            }
        });
        
        saveToLocalStorage();
        
        // تحديث العرض
        await loadNotifications(userType);
        
    } catch (error) {
        console.error('خطأ في تعيين جميع الإشعارات كمقروءة:', error);
        
        // تحديث محلياً
        const userId = systemData.currentUser.id;
        systemData.notifications.forEach(notification => {
            if (notification.user_id === userId) {
                notification.read = true;
            }
        });
        
        saveToLocalStorage();
        const userType = systemData.currentUser.type;
        loadNotifications(userType);
    }
}

// مسح جميع الإشعارات
async function clearAllNotifications() {
    if (confirm('هل أنت متأكد من حذف جميع الإشعارات؟')) {
        try {
            const userId = systemData.currentUser.id;
            const userType = systemData.currentUser.type;
            
            // حذف جميع الإشعارات من Supabase
            const { error } = await supabaseClient
                .from('notifications')
                .delete()
                .eq('user_id', userId);
            
            if (error) {
                console.error('خطأ في حذف جميع الإشعارات:', error);
            }
            
            // تحديث البيانات المحلية
            systemData.notifications = systemData.notifications.filter(n => n.user_id !== userId);
            saveToLocalStorage();
            
            // تحديث العرض
            await loadNotifications(userType);
            
            alert('تم حذف جميع الإشعارات بنجاح!');
            
        } catch (error) {
            console.error('خطأ في مسح جميع الإشعارات:', error);
            alert('خطأ في حذف الإشعارات. حاول مرة أخرى.');
        }
    }
}

// ============ دوال مساعدة ============

// تحميل جميع البيانات من Supabase
async function loadAllDataFromSupabase() {
    try {
        console.log('جاري تحميل جميع البيانات من Supabase...');
        
        // جلب جميع البيانات في وقت واحد
        const [
            { data: users, error: usersError },
            { data: tasks, error: tasksError },
            { data: evaluations, error: evaluationsError },
            { data: jobDescriptions, error: jobDescError },
            { data: announcements, error: announcementsError },
            { data: notifications, error: notificationsError }
        ] = await Promise.all([
            supabaseClient.from('users').select('*'),
            supabaseClient.from('tasks').select('*'),
            supabaseClient.from('evaluations').select('*'),
            supabaseClient.from('job_descriptions').select('*'),
            supabaseClient.from('announcements').select('*'),
            supabaseClient.from('notifications').select('*')
        ]);
        
        // تحديث البيانات المحلية
        if (!usersError) systemData.users = users || [];
        if (!tasksError) systemData.tasks = tasks || [];
        if (!evaluationsError) systemData.evaluations = evaluations || [];
        if (!jobDescError) systemData.jobDescriptions = jobDescriptions || [];
        if (!announcementsError) systemData.announcements = announcements || [];
        if (!notificationsError) systemData.notifications = notifications || [];
        
        console.log('تم تحميل جميع البيانات بنجاح');
        
    } catch (error) {
        console.error('خطأ في تحميل البيانات من Supabase:', error);
        loadFromLocalStorage();
    }
}

// تحميل البيانات من التخزين المحلي
function loadFromLocalStorage() {
    try {
        const savedData = localStorage.getItem('employeeSystemData');
        if (savedData) {
            const parsedData = JSON.parse(savedData);
            
            systemData.users = parsedData.users || [];
            systemData.tasks = parsedData.tasks || [];
            systemData.evaluations = parsedData.evaluations || [];
            systemData.jobDescriptions = parsedData.jobDescriptions || [];
            systemData.announcements = parsedData.announcements || [];
            systemData.notifications = parsedData.notifications || [];
            
            console.log('تم تحميل البيانات من التخزين المحلي');
        } else {
            console.log('لا توجد بيانات محفوظة محلياً');
            // استخدام البيانات الافتراضية
            initializeDefaultData();
        }
    } catch (error) {
        console.error('خطأ في تحميل البيانات المحلية:', error);
        initializeDefaultData();
    }
}

// حفظ البيانات إلى التخزين المحلي
function saveToLocalStorage() {
    try {
        const dataToSave = {
            users: systemData.users,
            tasks: systemData.tasks,
            evaluations: systemData.evaluations,
            jobDescriptions: systemData.jobDescriptions,
            announcements: systemData.announcements,
            notifications: systemData.notifications
        };
        
        localStorage.setItem('employeeSystemData', JSON.stringify(dataToSave));
    } catch (error) {
        console.error('خطأ في حفظ البيانات المحلية:', error);
    }
}

// تهيئة البيانات الافتراضية
function initializeDefaultData() {
    // بيانات افتراضية للمستخدمين
    systemData.users = [
        {
            id: 1,
            name: 'مدير النظام',
            email: 'manager@haier-innovation.com',
            password: '123456',
            type: 'manager',
            department: 'management',
            hire_date: '2023-01-01'
        },
        {
            id: 2,
            name: 'أحمد محمد',
            email: 'ahmed@haier-innovation.com',
            password: '123456',
            type: 'employee',
            department: 'hr',
            hire_date: '2023-02-15'
        },
        {
            id: 3,
            name: 'سارة علي',
            email: 'sara@haier-innovation.com',
            password: '123456',
            type: 'employee',
            department: 'training',
            hire_date: '2023-03-20'
        }
    ];
    
    // بيانات افتراضية للمهام
    systemData.tasks = [
        {
            id: 1,
            employee_id: 2,
            title: 'مراجعة ملفات التوظيف الجديدة',
            description: 'مراجعة وتدقيق ملفات الموظفين الجدد والتأكد من اكتمال المستندات',
            deadline: '2024-01-30',
            priority: 'high',
            weight: 8,
            status: 'completed',
            created_date: '2024-01-15',
            completion_date: '2024-01-25',
            criteria_values: {
                discipline: 85,
                quality: 90,
                achievement: 95,
                efficiency: 80,
                teamwork: 75,
                integrity: 95
            }
        },
        {
            id: 2,
            employee_id: 3,
            title: 'إعداد خطة التدريب للربع الأول',
            description: 'إعداد خطة تدريبية شاملة لموظفي الشركة للربع الأول من العام',
            deadline: '2024-02-10',
            priority: 'medium',
            weight: 7,
            status: 'pending',
            created_date: '2024-01-20',
            completion_date: null,
            criteria_values: {
                discipline: 70,
                quality: 75,
                achievement: 65,
                efficiency: 80,
                teamwork: 85,
                integrity: 90
            }
        }
    ];
    
    // بيانات افتراضية للتقييمات
    systemData.evaluations = [
        {
            id: 1,
            employee_id: 2,
            task_id: 1,
            date: '2024-01-25',
            criteria: {
                discipline: 85,
                quality: 90,
                achievement: 95,
                efficiency: 80,
                teamwork: 75,
                integrity: 95
            },
            overall_score: 87,
            calculated: true,
            comments: {
                accuracy: 90,
                timing: 100,
                help: 100,
                difficulty: 80,
                satisfaction: 90,
                additional: 'تم إنجاز المهمة بشكل ممتاز'
            }
        }
    ];
    
    // بيانات افتراضية للأوصاف الوظيفية
    systemData.jobDescriptions = [
        {
            id: 1,
            employee_id: 2,
            job_title: 'أخصائي موارد بشرية',
            description: 'مسؤول عن إدارة ملفات الموظفين وتنفيذ سياسات الموارد البشرية',
            responsibilities: 'مراجعة ملفات التوظيف، متابعة إجازات الموظفين، تنظيم سجلات الموظفين',
            requirements: 'بكالوريوس إدارة أعمال، خبرة 3 سنوات في مجال الموارد البشرية',
            last_updated: '2024-01-15'
        }
    ];
    
    // بيانات افتراضية للإعلانات
    systemData.announcements = [
        {
            id: 1,
            title: 'اجتماع الموظفين الشهري',
            content: 'سيتم عقد اجتماع الموظفين الشهري يوم الأربعاء القادم في قاعة المؤتمرات الرئيسية',
            date: '2024-01-25',
            author: 'مدير النظام'
        }
    ];
    
    // بيانات افتراضية للإشعارات
    systemData.notifications = [
        {
            id: 1,
            user_id: 2,
            title: 'مهمة مكتملة',
            message: 'تم إكمال مهمة مراجعة ملفات التوظيف الجديدة بنجاح',
            type: 'task_completed',
            link: 'empTasks',
            read: false,
            created_at: '2024-01-25T10:30:00Z'
        },
        {
            id: 2,
            user_id: 2,
            title: 'رسالة تحفيزية',
            message: 'أحسنت عملاً! أداؤك المتميز محل تقدير. استمر في العطاء والتميز.',
            type: 'motivation',
            link: 'empMotivations',
            read: false,
            created_at: '2024-01-26T09:15:00Z'
        }
    ];
    
    saveToLocalStorage();
}

// حساب التقييم الشامل بناءً على المعايير
function calculateOverallEvaluation(criteria) {
    let totalScore = 0;
    
    // التأكد من أن جميع القيم صالحة
    for (const criterion in criteria) {
        const value = Math.max(0, Math.min(100, criteria[criterion]));
        totalScore += value * evaluationCriteria[criterion].weight;
    }
    
    // التأكد من أن النتيجة النهائية بين 0 و 100
    totalScore = Math.max(0, Math.min(100, totalScore));
    return Math.round(totalScore);
}

// حساب التقييم المرجح للموظف
function calculateEmployeeWeightedEvaluation(employeeId) {
    const employeeEvaluations = systemData.evaluations.filter(e => e.employee_id === employeeId);
    
    if (employeeEvaluations.length === 0) return 0;
    
    let weightedSum = 0;
    let totalWeight = 0;
    
    employeeEvaluations.forEach(evaluation => {
        const task = systemData.tasks.find(t => t.id === evaluation.task_id);
        const weight = task ? task.weight : 5;
        const overall = evaluation.overall_score || calculateOverallEvaluation(evaluation.criteria);
        
        weightedSum += overall * weight;
        totalWeight += weight;
    });
    
    return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
}

// الحصول على اسم القسم
function getDepartmentName(departmentCode) {
    const departments = {
        'hr': 'الموارد البشرية',
        'training': 'التدريب',
        'consulting': 'الاستشارات',
        'marketing': 'التسويق',
        'finance': 'المالية',
        'management': 'الإدارة'
    };
    
    return departments[departmentCode] || departmentCode;
}

// الحصول على اسم الشهر
function getMonthName(monthNumber) {
    const months = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
    ];
    
    return months[monthNumber - 1] || `الشهر ${monthNumber}`;
}

// الحصول على اسم الأولوية
function getPriorityName(priorityCode) {
    const priorities = {
        'low': 'منخفضة',
        'medium': 'متوسطة',
        'high': 'عالية'
    };
    
    return priorities[priorityCode] || priorityCode;
}

// الحصول على اسم الحالة
function getStatusName(statusCode) {
    const statuses = {
        'pending': 'قيد التنفيذ',
        'completed': 'مكتملة'
    };
    
    return statuses[statusCode] || statusCode;
}

// تنسيق التاريخ
function formatDate(dateString) {
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    
    return `${year}-${month}-${day}`;
}

// تنسيق وقت الإشعار
function formatNotificationTime(dateString) {
    const now = new Date();
    const notificationDate = new Date(dateString);
    const diffInSeconds = Math.floor((now - notificationDate) / 1000);
    
    if (diffInSeconds < 60) {
        return 'الآن';
    } else if (diffInSeconds < 3600) {
        const minutes = Math.floor(diffInSeconds / 60);
        return `قبل ${minutes} دقيقة`;
    } else if (diffInSeconds < 86400) {
        const hours = Math.floor(diffInSeconds / 3600);
        return `قبل ${hours} ساعة`;
    } else {
        const days = Math.floor(diffInSeconds / 86400);
        return `قبل ${days} يوم`;
    }
}