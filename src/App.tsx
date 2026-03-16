/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Sparkles, 
  CheckCircle2, 
  Circle, 
  Plus, 
  Trash2, 
  Calendar, 
  ChevronRight,
  Target,
  Sun,
  Moon,
  History,
  ArrowLeft,
  Quote,
  CheckCircle
} from "lucide-react";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  orderBy,
  getDocs,
  limit,
  Timestamp
} from "firebase/firestore";
import { db } from "./firebase";
import { getMotivationalQuote } from "./services/geminiService";

// --- Types ---
interface Task {
  id: string;
  userId: string;
  date: string;
  text: string;
  completed: boolean;
  createdAt: any;
}

interface DailySummary {
  id?: string;
  userId: string;
  date: string;
  completedToday: boolean;
  tomorrowPlan: string;
  createdAt: any;
}

const TING_USER_ID = "ting_default"; // Single user mode

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [history, setHistory] = useState<DailySummary[]>([]);
  const [quote, setQuote] = useState("");
  const [newTaskText, setNewTaskText] = useState("");
  const [tomorrowPlan, setTomorrowPlan] = useState("");
  const [view, setView] = useState<"today" | "history">("today");
  const [isMigrating, setIsMigrating] = useState(false);
  
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // --- Auto-populate Tasks from Yesterday's Plan ---
  useEffect(() => {
    const checkAndMigrate = async () => {
      // 1. Check if today already has tasks
      const todayTasksQuery = query(
        collection(db, "tasks"),
        where("userId", "==", TING_USER_ID),
        where("date", "==", today)
      );
      const todayTasksSnap = await getDocs(todayTasksQuery);
      
      if (todayTasksSnap.empty && !isMigrating) {
        setIsMigrating(true);
        // 2. Look for yesterday's summary
        const yesterdaySummaryQuery = query(
          collection(db, "dailySummaries"),
          where("userId", "==", TING_USER_ID),
          where("date", "==", yesterday)
        );
        const yesterdaySnap = await getDocs(yesterdaySummaryQuery);
        
        if (!yesterdaySnap.empty) {
          const yesterdayData = yesterdaySnap.docs[0].data() as DailySummary;
          const planLines = yesterdayData.tomorrowPlan.split('\n').filter(line => line.trim());
          
          // 3. Create tasks from plan
          for (const line of planLines) {
            await addDoc(collection(db, "tasks"), {
              userId: TING_USER_ID,
              date: today,
              text: line.trim(),
              completed: false,
              createdAt: serverTimestamp()
            });
          }
        }
        setIsMigrating(false);
      }
    };

    checkAndMigrate();
  }, [today, yesterday]);

  // --- Real-time Data ---
  useEffect(() => {
    const tasksQuery = query(
      collection(db, "tasks"),
      where("userId", "==", TING_USER_ID),
      where("date", "==", today),
      orderBy("createdAt", "asc")
    );

    const unsubscribeTasks = onSnapshot(tasksQuery, (snapshot) => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
    });

    const summaryQuery = query(
      collection(db, "dailySummaries"),
      where("userId", "==", TING_USER_ID),
      where("date", "==", today)
    );

    const unsubscribeSummary = onSnapshot(summaryQuery, (snapshot) => {
      if (!snapshot.empty) {
        const s = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as DailySummary;
        setSummary(s);
        setTomorrowPlan(s.tomorrowPlan);
      } else {
        setSummary(null);
      }
    });

    const historyQuery = query(
      collection(db, "dailySummaries"),
      where("userId", "==", TING_USER_ID),
      orderBy("date", "desc"),
      limit(30)
    );

    const unsubscribeHistory = onSnapshot(historyQuery, (snapshot) => {
      setHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DailySummary)));
    });

    return () => {
      unsubscribeTasks();
      unsubscribeSummary();
      unsubscribeHistory();
    };
  }, [today]);

  // --- Quote ---
  useEffect(() => {
    getMotivationalQuote().then(setQuote);
  }, [today]);

  // --- Actions ---
  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    await addDoc(collection(db, "tasks"), {
      userId: TING_USER_ID,
      date: today,
      text: newTaskText.trim(),
      completed: false,
      createdAt: serverTimestamp()
    });
    setNewTaskText("");
  };

  const toggleTask = async (task: Task) => {
    await updateDoc(doc(db, "tasks", task.id), { completed: !task.completed });
  };

  const deleteTask = async (id: string) => {
    await deleteDoc(doc(db, "tasks", id));
  };

  const saveSummary = async () => {
    const data = {
      userId: TING_USER_ID,
      date: today,
      completedToday: tasks.every(t => t.completed) && tasks.length > 0,
      tomorrowPlan: tomorrowPlan,
      createdAt: serverTimestamp()
    };

    if (summary?.id) {
      await updateDoc(doc(db, "dailySummaries", summary.id), data);
    } else {
      await addDoc(collection(db, "dailySummaries"), data);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#2D2926] selection:bg-emerald-100 relative overflow-hidden font-sans">
      {/* Grain Texture Overlay */}
      <div className="grain" />

      {/* Atmospheric Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            x: [0, 50, 0],
            y: [0, -30, 0]
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute -top-[10%] -left-[10%] w-[60%] h-[60%] rounded-full bg-emerald-100/30 blur-[140px]" 
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.1, 1],
            x: [0, -40, 0],
            y: [0, 60, 0]
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute top-[20%] -right-[10%] w-[50%] h-[50%] rounded-full bg-rose-100/20 blur-[120px]" 
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.3, 1],
            x: [0, 30, 0],
            y: [0, 40, 0]
          }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-[10%] left-[10%] w-[70%] h-[70%] rounded-full bg-indigo-100/20 blur-[160px]" 
        />
      </div>

      {/* Navigation Rail / Top Bar */}
      <nav className="fixed top-0 left-0 right-0 bg-white/30 backdrop-blur-2xl border-b border-white/20 z-50">
        <div className="max-w-2xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-stone-900 rounded-xl flex items-center justify-center shadow-lg shadow-stone-900/10">
              <Target className="w-5 h-5 text-white" />
            </div>
            <span className="font-serif font-bold text-xl tracking-tight text-stone-900">婷的考研加油站</span>
          </div>
          <button 
            onClick={() => setView(view === "today" ? "history" : "today")}
            className="px-4 py-2 rounded-xl bg-white/50 hover:bg-white/80 transition-all flex items-center gap-2 text-stone-600 border border-white/40 shadow-sm hover:shadow-md active:scale-95"
          >
            {view === "today" ? (
              <><History className="w-4 h-4" /> <span className="text-sm font-semibold">历史记录</span></>
            ) : (
              <><ArrowLeft className="w-4 h-4" /> <span className="text-sm font-semibold">返回主页</span></>
            )}
          </button>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-6 pt-24 pb-32 relative z-10">
        <AnimatePresence mode="wait">
          {view === "today" ? (
            <motion.div 
              key="today"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-12"
            >
              {/* Hero Quote - Redesigned for maximum impact */}
              <section className="relative py-20 px-10 bg-stone-900 rounded-[56px] shadow-2xl shadow-stone-900/30 overflow-hidden group border border-white/10">
                {/* Animated Background Gradients for Quote */}
                <div className="absolute inset-0 overflow-hidden">
                  <motion.div 
                    animate={{ 
                      opacity: [0.1, 0.2, 0.1],
                      scale: [1, 1.2, 1],
                    }}
                    transition={{ duration: 10, repeat: Infinity }}
                    className="absolute -top-1/2 -left-1/2 w-full h-full bg-[radial-gradient(circle_at_center,#10b981_0%,transparent_70%)]" 
                  />
                  <motion.div 
                    animate={{ 
                      opacity: [0.1, 0.15, 0.1],
                      scale: [1, 1.1, 1],
                    }}
                    transition={{ duration: 12, repeat: Infinity, delay: 2 }}
                    className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-[radial-gradient(circle_at_center,#6366f1_0%,transparent_70%)]" 
                  />
                </div>
                
                <div className="relative z-10 space-y-8">
                  <div className="flex justify-center">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: 48 }}
                      className="h-1 bg-emerald-400/40 rounded-full" 
                    />
                  </div>
                  <p className="text-2xl md:text-4xl font-serif font-medium leading-snug text-white text-center tracking-tight px-2">
                    {quote || "正在为你准备今天的动力..."}
                  </p>
                  <div className="flex flex-col items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-emerald-400 animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-400/70">Keep Going, Ting</span>
                    </div>
                    <div className="w-1 h-1 bg-white/20 rounded-full" />
                  </div>
                </div>
              </section>

              {/* Tasks */}
              <section className="space-y-6">
                <div className="flex items-center justify-between px-4">
                  <h2 className="text-xl font-serif font-bold flex items-center gap-3 text-stone-800">
                    <div className="w-9 h-9 rounded-2xl bg-amber-100 flex items-center justify-center shadow-sm">
                      <Sun className="w-5 h-5 text-amber-600" />
                    </div>
                    今日学习目标
                  </h2>
                  <div className="flex items-center gap-3 bg-white/40 backdrop-blur-sm px-4 py-2 rounded-2xl border border-white/60 shadow-sm">
                    <div className="h-1.5 w-20 bg-stone-200 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                        initial={{ width: 0 }}
                        animate={{ width: `${tasks.length > 0 ? (tasks.filter(t => t.completed).length / tasks.length) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-black text-stone-500 font-mono">
                      {tasks.filter(t => t.completed).length}/{tasks.length}
                    </span>
                  </div>
                </div>

                <div className="bg-white/40 backdrop-blur-xl rounded-[44px] p-3 border border-white/80 shadow-sm">
                  <form onSubmit={addTask} className="flex gap-2 p-2">
                    <input 
                      type="text" 
                      value={newTaskText}
                      onChange={(e) => setNewTaskText(e.target.value)}
                      placeholder="写下你要完成的任务..."
                      className="flex-1 bg-white/60 border border-stone-100 rounded-[28px] px-7 py-4 focus:ring-4 focus:ring-emerald-500/5 transition-all outline-none text-stone-700 placeholder:text-stone-300 font-medium"
                    />
                    <button 
                      type="submit"
                      className="bg-stone-900 text-white p-4 rounded-[28px] hover:bg-stone-800 transition-all active:scale-90 shadow-xl shadow-stone-900/10"
                    >
                      <Plus className="w-6 h-6" />
                    </button>
                  </form>

                  <div className="p-2 space-y-1">
                    <AnimatePresence mode="popLayout">
                      {tasks.map(task => (
                        <motion.div 
                          key={task.id}
                          layout
                          initial={{ opacity: 0, scale: 0.98, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -10 }}
                          className={`group flex items-center gap-4 p-5 rounded-[32px] transition-all duration-500 ${
                            task.completed ? 'bg-stone-50/30' : 'hover:bg-white/80'
                          }`}
                        >
                          <button 
                            onClick={() => toggleTask(task)}
                            className={`shrink-0 transition-all duration-500 active:scale-75 ${task.completed ? 'text-emerald-500' : 'text-stone-200 group-hover:text-stone-300'}`}
                          >
                            {task.completed ? <CheckCircle2 className="w-8 h-8" /> : <Circle className="w-8 h-8" />}
                          </button>
                          <span className={`flex-1 text-lg font-medium transition-all duration-500 ${task.completed ? 'line-through text-stone-300' : 'text-stone-700'}`}>
                            {task.text}
                          </span>
                          <button 
                            onClick={() => deleteTask(task.id)}
                            className="opacity-0 group-hover:opacity-100 p-2 text-stone-200 hover:text-red-400 transition-all"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    {tasks.length === 0 && (
                      <div className="text-center py-16 text-stone-300 font-serif italic text-lg">
                        今天还没有定下目标哦
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Night Summary */}
              <section className="space-y-6">
                <div className="flex items-center justify-between px-4">
                  <h2 className="text-xl font-serif font-bold flex items-center gap-3 text-stone-800">
                    <div className="w-9 h-9 rounded-2xl bg-indigo-100 flex items-center justify-center shadow-sm">
                      <Moon className="w-5 h-5 text-indigo-600" />
                    </div>
                    夜晚总结与计划
                  </h2>
                </div>

                <div className="bg-white/40 backdrop-blur-xl rounded-[48px] p-10 border border-white/80 shadow-sm space-y-10">
                  <div className="flex items-center gap-6 p-7 bg-white/60 rounded-[32px] border border-white shadow-sm">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-inner ${tasks.every(t => t.completed) && tasks.length > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                      {tasks.every(t => t.completed) && tasks.length > 0 ? <CheckCircle className="w-8 h-8" /> : <Target className="w-8 h-8" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-stone-800 text-lg">今日进度反馈</h4>
                      <p className="text-stone-500 font-medium">
                        {tasks.every(t => t.completed) && tasks.length > 0 ? "圆满完成！婷，你真的很棒。" : "还有一点点没做完，明天继续努力！"}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-5">
                    <label className="block text-[11px] font-black text-stone-400 uppercase tracking-[0.3em] px-3">
                      明天的学习计划
                    </label>
                    <textarea 
                      value={tomorrowPlan}
                      onChange={(e) => setTomorrowPlan(e.target.value)}
                      placeholder="写下明天的目标，每行一个..."
                      className="w-full bg-white/60 border border-stone-100 rounded-[36px] px-9 py-9 focus:ring-8 focus:ring-indigo-500/5 transition-all outline-none min-h-[240px] text-stone-700 leading-relaxed text-lg placeholder:text-stone-200 shadow-sm"
                    />
                  </div>

                  <button 
                    onClick={saveSummary}
                    className="w-full bg-indigo-600 text-white py-7 rounded-[32px] font-bold text-xl hover:bg-indigo-700 transition-all shadow-2xl shadow-indigo-600/30 active:scale-[0.98] flex items-center justify-center gap-3 group"
                  >
                    <span>保存并晚安</span>
                    <motion.div
                      animate={{ x: [0, 5, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      <Sparkles className="w-6 h-6 opacity-60 group-hover:opacity-100" />
                    </motion.div>
                  </button>
                </div>
              </section>
            </motion.div>
          ) : (
            <motion.div 
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <h2 className="text-3xl font-serif font-bold text-stone-900 px-2">成长足迹</h2>
              
              <div className="space-y-4">
                {history.map((item) => (
                  <div key={item.id} className="bg-white rounded-[32px] p-8 border border-stone-100 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <Calendar className="w-5 h-5 text-stone-400" />
                        <span className="font-bold text-stone-800">{item.date}</span>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-tighter ${item.completedToday ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-500'}`}>
                        {item.completedToday ? "全部完成" : "部分完成"}
                      </span>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-stone-400 uppercase tracking-widest">当时的计划</h4>
                      <p className="text-stone-600 whitespace-pre-wrap leading-relaxed italic">
                        {item.tomorrowPlan}
                      </p>
                    </div>
                  </div>
                ))}
                {history.length === 0 && (
                  <div className="text-center py-20 text-stone-400 italic">
                    还没有历史记录，从今天开始积累吧！
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Floating Action Button for Tomorrow (Desktop only or subtle hint) */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-2xl px-6 pointer-events-none">
        <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-full py-3 px-6 text-center text-xs font-medium text-stone-400 pointer-events-auto">
          考研倒计时：坚持就是胜利，婷！
        </div>
      </div>
    </div>
  );
}
