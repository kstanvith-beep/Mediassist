import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  serverTimestamp, 
  query, 
  orderBy 
} from 'firebase/firestore';
import { 
  Activity, 
  Users, 
  Calendar, 
  Clock, 
  CheckCircle, 
  UserPlus, 
  ChevronRight, 
  Stethoscope, 
  LogOut, 
  Menu,
  AlertCircle,
  ArrowLeft,
  LayoutGrid,
  Siren,
  Heart,
  MessageCircle,
  Send,
  X,
  MessageSquare,
  User,
  Smile,
  ArrowRightCircle, 
  Lock, 
  Key
} from 'lucide-react';

// --- CONFIGURATION ---
const DOCTORS = [
  { name: "Dr. Sarah Smith", specialty: "General Physician", id: "sarah", password: "1234" },
  { name: "Dr. James Wilson", specialty: "Pediatrics", id: "james", password: "1234" },
  { name: "Dr. Emily Chen", specialty: "Cardiology", id: "emily", password: "1234" },
  { name: "Dr. Raj Patel", specialty: "Orthopedics", id: "raj", password: "1234" }
];

// --- FIREBASE CONFIGURATION ---
// ---------------------------------------------------------------------
// CRITICAL: REPLACE THIS SECTION WITH YOUR OWN KEYS FROM FIREBASE CONSOLE
// ---------------------------------------------------------------------
const firebaseConfig = {
   apiKey: "AIzaSyAshGPBhM00rgI5P7Vvyb-IUCiqVjdq-NA",
  authDomain: "mediassist-app-977a4.firebaseapp.com",
  projectId: "mediassist-app-977a4",
  storageBucket: "mediassist-app-977a4.firebasestorage.app",
  messagingSenderId: "309895876858",
  appId: "1:309895876858:web:7f605c696910aadd1d7943",
  measurementId: "G-M05J2YLMJN"
};

// Initialize Firebase safely
let app;
let auth;
let db;

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (e) {
  console.error("Firebase Init Error:", e);
}

const appId = 'mediassist-local'; 

// --- MAIN APP COMPONENT ---
export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('landing');
  const [appointments, setAppointments] = useState([]);
  const [messages, setMessages] = useState([]); 
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 1. Authenticate
  useEffect(() => {
    if (!auth) {
      setError("Firebase configuration missing. Check App.jsx.");
      setLoading(false);
      return;
    }

    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err) {
        console.error("Auth error:", err);
        setError("Authentication failed. Check console.");
        setLoading(false);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Fetch Data (Real-time Appointments)
  useEffect(() => {
    if (!user || !db) return;
    
    try {
      // Using private user path to ensure write permissions work immediately
      const q = collection(db, 'artifacts', appId, 'users', user.uid, 'appointments');
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          // Safety check: Ensure timestamp exists or default to now
          timestamp: doc.data().timestamp?.toDate ? doc.data().timestamp.toDate() : new Date() 
        }));
        const sortedData = data.sort((a, b) => a.timestamp - b.timestamp);
        setAppointments(sortedData);
        setLoading(false);
      }, (err) => {
        console.error("Data fetch error:", err);
        setLoading(false); 
      });
      return () => unsubscribe();
    } catch (err) {
      console.error("Setup error:", err);
      setLoading(false);
    }
  }, [user]);

  // 3. Fetch Messages
  useEffect(() => {
    if (!user || !db) return;
    try {
      const q = collection(db, 'artifacts', appId, 'users', user.uid, 'messages');
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          timestamp: doc.data().timestamp?.toDate ? doc.data().timestamp.toDate() : new Date() 
        }));
        const sortedMessages = data.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(sortedMessages);
      }, (err) => {
        console.error("Message fetch error:", err);
      });
      return () => unsubscribe();
    } catch (err) {
      console.error("Message setup error:", err);
    }
  }, [user]);

  // --- ACTIONS ---
  const bookAppointment = async (patientData) => {
    if (!user) {
      alert("System is initializing. Please try again in a moment.");
      return false;
    }
    
    try {
      const today = new Date().toDateString();
      const todayCount = appointments.filter(a => {
        if (!a.timestamp || typeof a.timestamp.toDateString !== 'function') return false;
        return a.timestamp.toDateString() === today;
      }).length;

      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'appointments'), {
        ...patientData,
        status: 'waiting', 
        tokenNumber: todayCount + 1,
        timestamp: serverTimestamp(),
        creatorId: user.uid
      });
      return true;
    } catch (err) {
      console.error("Booking error:", err);
      alert("Failed to book: " + err.message);
      return false;
    }
  };

  const updateStatus = async (id, newStatus) => {
    if (!user) return;
    try {
      const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'appointments', id);
      await updateDoc(docRef, { status: newStatus });
    } catch (err) {
      console.error("Update error:", err);
    }
  };

  const sendMessage = async (text, senderId, senderName, receiverId, receiverName) => {
    if (!user || !text.trim()) return;
    try {
      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'messages'), {
        text,
        senderId,
        senderName,
        receiverId,
        receiverName,
        timestamp: serverTimestamp(),
        participants: [senderId, receiverId]
      });
      return true;
    } catch (err) {
      console.error("Send Message Error:", err);
      return false;
    }
  };

  // --- NAVIGATION HELPERS ---
  const goHome = () => setView('landing');

  if (loading) return <div className="flex items-center justify-center h-screen bg-gray-50 text-blue-600">Loading MediAssist...</div>;
  if (error) return <div className="flex items-center justify-center h-screen bg-red-50 text-red-600 p-4 text-center">{error}</div>;

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={goHome}>
            <div className="bg-blue-600 p-2 rounded-lg shadow-sm">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div className="flex flex-col">
               <span className="text-xl font-bold bg-gradient-to-r from-blue-700 to-blue-500 bg-clip-text text-transparent leading-none">
                MediAssist
              </span>
              <span className="text-xs text-slate-500 font-medium tracking-wide flex items-center gap-1">
                Healing Hands, Caring Hearts <Heart className="w-3 h-3 text-red-400 fill-current" />
              </span>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden lg:flex items-center gap-2 text-sm text-slate-500 italic border-r border-slate-200 pr-6">
              "Your wellness is our mission."
            </div>
            {view !== 'landing' && (
              <button onClick={goHome} className="text-sm font-medium text-slate-500 hover:text-blue-600 transition-colors">
                Home
              </button>
            )}
            <div className="text-xs text-slate-400 hidden sm:block">v2.9 • Fixed Queue</div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative">
        {view === 'landing' && <LandingPage setView={setView} />}
        
        {view === 'patient' && (
          <>
            <PatientPortal onBook={bookAppointment} appointments={appointments} goHome={goHome} />
            <ChatAssistant user={user} messages={messages} onSendMessage={sendMessage} />
          </>
        )}
        
        {view === 'doctor' && (
          <DoctorDashboardHub 
            appointments={appointments} 
            onUpdateStatus={updateStatus} 
            messages={messages} 
            onSendMessage={sendMessage}
          />
        )}
        
        {/* FIXED: Added Safe Rendering for Live Queue Board */}
        {view === 'queue' && <LiveQueueBoard appointments={appointments || []} />}
      </main>
    </div>
  );
}

// --- COMPONENT: LIVE QUEUE BOARD (FIXED) ---

function LiveQueueBoard({ appointments }) {
  // Safe Filtering: Check if 'a' exists before accessing properties
  const waiting = appointments
    .filter(a => a && a.status === 'waiting')
    .sort((a,b) => {
      const isEmergencyA = a.isEmergency || false;
      const isEmergencyB = b.isEmergency || false;
      if (isEmergencyA === isEmergencyB) {
        return (a.tokenNumber || 0) - (b.tokenNumber || 0);
      }
      return isEmergencyA ? -1 : 1;
    });

  const consulting = appointments.filter(a => a && a.status === 'consulting');

  return (
    <div className="min-h-screen bg-slate-900 p-4 sm:p-8 text-white">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-10 border-b border-slate-700 pb-6">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
              <Activity className="w-8 h-8" />
            </div>
            <div>
              <div className="text-sm text-blue-400 font-normal tracking-wider uppercase mb-1">Multi-Specialty</div>
              Live Status Board
            </div>
          </h1>
          <div className="text-right hidden sm:block">
            <div className="text-slate-400 text-sm uppercase tracking-widest">Current Time</div>
            <div className="text-xl font-mono">{new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* NOW SERVING - Large Area */}
          <div className="lg:col-span-5">
             <h2 className="text-xl text-blue-400 font-bold uppercase tracking-widest mb-4 border-l-4 border-blue-500 pl-3">Now Serving</h2>
             <div className="space-y-4">
               {consulting.length === 0 && (
                 <div className="p-12 rounded-3xl border-2 border-dashed border-slate-700 text-center text-slate-600 text-xl">
                   Waiting for doctor...
                 </div>
               )}
               {consulting.map(pt => (
                 <div key={pt.id} className="bg-blue-600 rounded-3xl p-8 shadow-2xl shadow-blue-900/50 animate-pulse">
                    <div className="text-blue-200 text-sm uppercase tracking-wider mb-2">Token Number</div>
                    <div className="text-8xl font-black tracking-tighter mb-4">#{pt.tokenNumber || '-'}</div>
                    <div className="text-3xl font-bold mb-2">{pt.name || 'Unknown Patient'}</div>
                    <div className="text-blue-200 text-lg mb-4 flex items-center gap-2">
                       <Stethoscope className="w-5 h-5" /> {pt.doctor || 'General Physician'}
                    </div>
                    <div className="mt-4 inline-block bg-blue-800 px-4 py-2 rounded-lg text-sm font-medium text-blue-100">
                      Room 1
                    </div>
                 </div>
               ))}
             </div>
          </div>

          {/* UP NEXT - List */}
          <div className="lg:col-span-7">
            <h2 className="text-xl text-slate-400 font-bold uppercase tracking-widest mb-4 border-l-4 border-slate-600 pl-3">Up Next</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {waiting.slice(0, 6).map((pt, i) => (
                <div key={pt.id} className={`p-6 rounded-xl border flex justify-between items-center ${pt.isEmergency ? 'bg-red-900/40 border-red-500' : 'bg-slate-800 border-slate-700'}`}>
                   <div>
                     <div className="flex items-center gap-2 mb-1">
                       <span className="text-2xl font-bold text-white">Token #{pt.tokenNumber || '-'}</span>
                       {pt.isEmergency && <Siren className="w-5 h-5 text-red-500 animate-pulse" />}
                     </div>
                     <div className="text-slate-400 text-lg mb-1">{pt.name || 'Unknown'}</div>
                     <div className="text-slate-500 text-sm">{pt.doctor || 'General'}</div>
                   </div>
                   {i === 0 && !pt.isEmergency && <span className="bg-orange-500 text-white text-xs font-bold px-2 py-1 rounded">Next</span>}
                   {pt.isEmergency && <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded animate-pulse">URGENT</span>}
                </div>
              ))}
              {waiting.length === 0 && (
                 <div className="col-span-full p-12 text-center text-slate-600 italic">
                   The queue is currently empty.
                 </div>
              )}
            </div>
            
            {waiting.length > 6 && (
              <div className="mt-6 p-4 bg-slate-800/50 rounded-xl text-center text-slate-500">
                + {waiting.length - 6} more patients waiting
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- OTHER SUB-COMPONENTS ---

function ChatAssistant({ user, messages, onSendMessage }) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState('init');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [patientName, setPatientName] = useState('');
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);

  const chatHistory = useMemo(() => {
    if (!selectedDoc || !user) return [];
    return messages.filter(m => 
      (m.senderId === user.uid && m.receiverId === selectedDoc.id) || 
      (m.senderId === selectedDoc.id && m.receiverId === user.uid)
    );
  }, [messages, selectedDoc, user]);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatHistory, isOpen, step]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    
    const success = await onSendMessage(
      inputText, 
      user.uid, 
      patientName || "Patient", 
      selectedDoc.id, 
      selectedDoc.name
    );
    
    if (success) setInputText('');
  };

  const startChat = (doc) => {
    setSelectedDoc(doc);
    setStep('chatting');
  };

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-xl transition-all hover:scale-110 z-50 flex items-center gap-2"
      >
        <MessageCircle className="w-6 h-6" />
        <span className="font-bold pr-2">Chat with Doctor</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 w-80 sm:w-96 h-[500px] bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 flex flex-col overflow-hidden font-sans">
      <div className="bg-blue-600 p-4 text-white flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="bg-white/20 p-1.5 rounded-lg">
            {step === 'chatting' ? <User className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="font-bold text-sm">
              {step === 'chatting' ? selectedDoc.name : 'MediAssist Chat'}
            </h3>
            <p className="text-xs text-blue-100">
              {step === 'chatting' ? 'Online' : 'Automated Assistant'}
            </p>
          </div>
        </div>
        <button onClick={() => setIsOpen(false)} className="hover:bg-blue-700 p-1 rounded transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 bg-slate-50 overflow-y-auto p-4">
        {step === 'init' && (
          <div className="space-y-4">
            <div className="bg-white p-3 rounded-xl rounded-tl-none shadow-sm border border-slate-200 text-sm text-slate-700 max-w-[85%]">
              Hello! I'm your virtual assistant. I can help you connect directly with our doctors.
            </div>
            <div className="bg-white p-3 rounded-xl rounded-tl-none shadow-sm border border-slate-200 text-sm text-slate-700 max-w-[85%]">
              First, what is your name?
            </div>
            <form onSubmit={(e) => { e.preventDefault(); if(patientName) setStep('selecting_doc'); }} className="mt-4">
               <input 
                 autoFocus
                 className="w-full p-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                 placeholder="Enter your name..."
                 value={patientName}
                 onChange={e => setPatientName(e.target.value)}
               />
               <button disabled={!patientName} type="submit" className="w-full mt-2 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                 Next
               </button>
            </form>
          </div>
        )}

        {step === 'selecting_doc' && (
           <div className="space-y-4">
             <div className="flex justify-end">
                <div className="bg-blue-600 text-white p-3 rounded-xl rounded-tr-none text-sm max-w-[85%]">
                  My name is {patientName}.
                </div>
             </div>
             <div className="bg-white p-3 rounded-xl rounded-tl-none shadow-sm border border-slate-200 text-sm text-slate-700 max-w-[85%]">
               Nice to meet you, {patientName}. Which doctor would you like to message?
             </div>
             <div className="space-y-2 mt-2">
               {DOCTORS.map(doc => (
                 <button 
                   key={doc.id}
                   onClick={() => startChat(doc)}
                   className="w-full text-left p-3 bg-white hover:bg-blue-50 border border-slate-200 rounded-xl text-sm transition-colors flex items-center gap-3 group"
                 >
                   <div className="bg-blue-100 text-blue-600 p-2 rounded-lg group-hover:bg-blue-200">
                     <Stethoscope className="w-4 h-4" />
                   </div>
                   <div>
                     <div className="font-bold text-slate-800">{doc.name}</div>
                     <div className="text-xs text-slate-500">{doc.specialty}</div>
                   </div>
                 </button>
               ))}
             </div>
           </div>
        )}

        {step === 'chatting' && (
          <div className="space-y-4">
            <div className="text-center text-xs text-slate-400 my-4">
              Chat started with {selectedDoc.name}
            </div>
            
            {chatHistory.length === 0 && (
              <div className="bg-white p-3 rounded-xl rounded-tl-none shadow-sm border border-slate-200 text-sm text-slate-700 max-w-[85%]">
                Hi {patientName}, how can I help you today?
              </div>
            )}

            {chatHistory.map((msg) => {
              const isMe = msg.senderId === user.uid;
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] p-3 rounded-xl text-sm shadow-sm ${isMe ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-700 rounded-tl-none'}`}>
                    {msg.text}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {step === 'chatting' && (
        <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 flex gap-2">
          <input 
            className="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Type your query..."
            value={inputText}
            onChange={e => setInputText(e.target.value)}
          />
          <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-lg transition-colors">
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}
    </div>
  );
}

function DoctorInbox({ doctor, messages, onSendMessage }) {
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const messagesEndRef = useRef(null);

  const conversations = useMemo(() => {
    const patientMap = new Map();
    if (!messages) return [];
    messages.forEach(m => {
      if (m.senderId === doctor.id || m.receiverId === doctor.id) {
        const otherId = m.senderId === doctor.id ? m.receiverId : m.senderId;
        const otherName = m.senderId === doctor.id ? m.receiverName : m.senderName;
        
        if (!patientMap.has(otherId)) {
          patientMap.set(otherId, { id: otherId, name: otherName, lastMsg: m });
        } else {
          if (m.timestamp > patientMap.get(otherId).lastMsg.timestamp) {
            patientMap.set(otherId, { ...patientMap.get(otherId), lastMsg: m });
          }
        }
      }
    });
    return Array.from(patientMap.values()).sort((a,b) => b.lastMsg.timestamp - a.lastMsg.timestamp);
  }, [messages, doctor]);

  const activeChat = useMemo(() => {
    if (!selectedPatientId) return [];
    return messages.filter(m => 
      (m.senderId === doctor.id && m.receiverId === selectedPatientId) ||
      (m.senderId === selectedPatientId && m.receiverId === doctor.id)
    );
  }, [messages, doctor, selectedPatientId]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeChat]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedPatientId) return;
    
    const patientName = conversations.find(c => c.id === selectedPatientId)?.name || "Patient";

    await onSendMessage(replyText, doctor.id, doctor.name, selectedPatientId, patientName);
    setReplyText('');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm h-[600px] flex overflow-hidden">
      <div className="w-1/3 border-r border-slate-200 flex flex-col">
        <div className="p-4 border-b border-slate-200 bg-slate-50">
           <h3 className="font-bold text-slate-700 flex items-center gap-2">
             <MessageSquare className="w-4 h-4" /> Inbox
           </h3>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-sm">No messages yet.</div>
          )}
          {conversations.map(conv => (
            <div 
              key={conv.id}
              onClick={() => setSelectedPatientId(conv.id)}
              className={`p-4 border-b border-slate-100 cursor-pointer hover:bg-slate-50 transition-colors ${selectedPatientId === conv.id ? 'bg-blue-50 border-l-4 border-l-blue-600' : ''}`}
            >
              <div className="font-bold text-slate-800 text-sm">{conv.name}</div>
              <div className="text-xs text-slate-500 truncate">{conv.lastMsg.text}</div>
              <div className="text-[10px] text-slate-400 mt-1">
                {conv.lastMsg.timestamp instanceof Date ? conv.lastMsg.timestamp.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : ''}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-slate-50">
        {!selectedPatientId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <MessageCircle className="w-12 h-12 mb-2 opacity-20" />
            <p>Select a conversation to reply</p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeChat.map(msg => {
                const isMe = msg.senderId === doctor.id;
                return (
                  <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] p-3 rounded-xl text-sm shadow-sm ${isMe ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-800'}`}>
                      {msg.text}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
            
            <form onSubmit={handleSend} className="p-4 bg-white border-t border-slate-200 flex gap-2">
               <input 
                 className="flex-1 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                 placeholder="Type your reply..."
                 value={replyText}
                 onChange={e => setReplyText(e.target.value)}
               />
               <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white px-4 rounded-lg font-medium transition-colors">
                 Send
               </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// --- SUB-COMPONENTS ---

function LandingPage({ setView }) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <div className="inline-block p-2 px-4 rounded-full bg-blue-50 text-blue-700 text-sm font-bold mb-6 tracking-wide uppercase">
          Welcome to MediAssist
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 sm:text-5xl sm:tracking-tight lg:text-6xl mb-4">
          Your Journey to <span className="text-blue-600">Better Health</span> Starts Here
        </h1>
        <p className="mt-5 max-w-2xl mx-auto text-xl text-slate-500">
          "The greatest wealth is health." We provide compassionate care with respect for your time.
          Book easily, wait comfortably, and heal quickly.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-3 max-w-5xl mx-auto">
        <Card 
          icon={<UserPlus className="w-8 h-8 text-green-600" />}
          title="For Patients"
          description="Start your recovery journey. Book an appointment and let us take care of the rest."
          actionText="Patient Portal"
          color="green"
          onClick={() => setView('patient')}
        />
        <Card 
          icon={<Stethoscope className="w-8 h-8 text-blue-600" />}
          title="For Doctors"
          description="Access your workspace to provide timely care to those waiting for you."
          actionText="Doctor Dashboard"
          color="blue"
          onClick={() => setView('doctor')}
        />
        <Card 
          icon={<Clock className="w-8 h-8 text-purple-600" />}
          title="Live Queue"
          description="View the real-time status of ongoing treatments in the waiting area."
          actionText="Open Display"
          color="purple"
          onClick={() => setView('queue')}
        />
      </div>
    </div>
  );
}

function Card({ icon, title, description, actionText, color, onClick }) {
  const colorClasses = {
    green: "hover:border-green-200 hover:shadow-green-100",
    blue: "hover:border-blue-200 hover:shadow-blue-100",
    purple: "hover:border-purple-200 hover:shadow-purple-100"
  };
  
  const btnClasses = {
    green: "bg-green-50 text-green-700 hover:bg-green-100",
    blue: "bg-blue-50 text-blue-700 hover:bg-blue-100",
    purple: "bg-purple-50 text-purple-700 hover:bg-purple-100"
  };

  return (
    <div 
      className={`bg-white rounded-2xl p-8 shadow-sm border border-slate-100 transition-all duration-300 cursor-pointer ${colorClasses[color]} shadow-lg`}
      onClick={onClick}
    >
      <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-6 ${btnClasses[color]} bg-opacity-50`}>
        {icon}
      </div>
      <h3 className="text-xl font-bold text-slate-900 mb-3">{title}</h3>
      <p className="text-slate-500 mb-8 leading-relaxed h-20">{description}</p>
      <button className={`w-full py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-colors ${btnClasses[color]}`}>
        {actionText} <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

function PatientPortal({ onBook, appointments, goHome }) {
  const [formData, setFormData] = useState({ name: '', phone: '', symptoms: '', doctor: DOCTORS[0].name, isEmergency: false });
  const [bookedToken, setBookedToken] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if(!formData.name || !formData.phone) return;
    
    const success = await onBook(formData);
    if (success) {
      setBookedToken(formData.name); 
      setFormData({ name: '', phone: '', symptoms: '', doctor: DOCTORS[0].name, isEmergency: false });
      setTimeout(() => setBookedToken(null), 5000);
    }
  };

  const waitingCount = appointments.filter(a => a.status === 'waiting').length;
  const currentToken = appointments.find(a => a.status === 'consulting')?.tokenNumber || '-';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className={`p-8 rounded-2xl shadow-sm border transition-all duration-500 ${formData.isEmergency ? 'bg-red-50 border-red-200' : 'bg-white border-slate-200'}`}>
          <h2 className={`text-2xl font-bold mb-6 flex items-center gap-2 ${formData.isEmergency ? 'text-red-700' : 'text-slate-900'}`}>
            {formData.isEmergency ? <Siren className="w-6 h-6 animate-pulse" /> : <Calendar className="w-6 h-6 text-blue-600" />}
            {formData.isEmergency ? 'Emergency Check-In' : 'Book Appointment'}
          </h2>
          
          {bookedToken ? (
            <div className="bg-green-50 text-green-800 p-4 rounded-xl flex items-center gap-3 mb-6 animate-pulse">
              <CheckCircle className="w-5 h-5" />
              <span>Appointment Booked Successfully! Check the board for your token.</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center gap-3 p-4 bg-white rounded-xl border border-slate-200">
              <input 
                type="checkbox"
                id="emergency-check"
                className="w-5 h-5 text-red-600 rounded focus:ring-red-500"
                checked={formData.isEmergency}
                onChange={e => setFormData({...formData, isEmergency: e.target.checked})}
              />
              <label htmlFor="emergency-check" className="text-slate-700 font-medium cursor-pointer select-none flex-1">
                 Prioritize as Emergency / Urgent Care
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Select Doctor</label>
              <select
                className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none bg-white"
                value={formData.doctor}
                onChange={e => setFormData({...formData, doctor: e.target.value})}
              >
                {DOCTORS.map(doc => (
                  <option key={doc.id} value={doc.name}>{doc.name} ({doc.specialty})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Patient Name</label>
              <input 
                type="text" 
                required
                className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                placeholder="e.g. John Doe"
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number</label>
              <input 
                type="tel" 
                required
                className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                placeholder="e.g. 98765 43210"
                value={formData.phone}
                onChange={e => setFormData({...formData, phone: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Symptoms (Optional)</label>
              <textarea 
                className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                placeholder="Brief description of problem..."
                rows="3"
                value={formData.symptoms}
                onChange={e => setFormData({...formData, symptoms: e.target.value})}
              />
            </div>
            <button 
              type="submit"
              className={`w-full text-white font-bold py-3 px-4 rounded-xl transition-all shadow-md hover:shadow-lg ${formData.isEmergency ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
            >
              {formData.isEmergency ? 'Alert Clinic & Get Token' : 'Get Token'}
            </button>
          </form>
        </div>

        <div className="space-y-6">
          <div className="bg-indigo-600 text-white p-8 rounded-2xl shadow-lg">
            <h3 className="text-lg font-medium text-indigo-200 mb-2">Current Token</h3>
            <div className="text-6xl font-extrabold tracking-tighter mb-2">
              #{currentToken}
            </div>
            <div className="text-indigo-200 text-sm">Currently in consultation</div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
             <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
               <Users className="w-5 h-5 text-slate-500" />
               Queue Overview
             </h3>
             <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl mb-2">
                <span className="text-slate-600">Waiting Patients</span>
                <span className="text-2xl font-bold text-slate-900">{waitingCount}</span>
             </div>
             <p className="text-xs text-slate-400 mt-4">
               * Updates automatically. Please wait for your token to be called.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function DoctorDashboardHub({ appointments, onUpdateStatus, messages, onSendMessage }) {
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [authTarget, setAuthTarget] = useState(null);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState(false);

  const handleDoctorClick = (doc) => {
    setAuthTarget(doc);
    setPassword('');
    setAuthError(false);
  };

  const verifyPassword = (e) => {
    e.preventDefault();
    if (password === authTarget.password) {
      setSelectedDoctor(authTarget);
      setAuthTarget(null);
    } else {
      setAuthError(true);
    }
  };

  if (authTarget) {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          <div className="bg-blue-600 p-6 text-center text-white">
            <Lock className="w-12 h-12 mx-auto mb-3 opacity-80" />
            <h2 className="text-xl font-bold">Doctor Verification</h2>
            <p className="text-blue-100 text-sm">Accessing {authTarget.name}'s Dashboard</p>
          </div>
          <div className="p-8">
            <form onSubmit={verifyPassword} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Access Code</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Key className="h-5 w-5 text-slate-400" />
                  </div>
                  <input 
                    type="password"
                    autoFocus
                    className={`w-full pl-10 p-3 rounded-lg border ${authError ? 'border-red-300 focus:ring-red-500' : 'border-slate-300 focus:ring-blue-500'} outline-none focus:ring-2 transition-all`}
                    placeholder="Enter password..."
                    value={password}
                    onChange={e => { setPassword(e.target.value); setAuthError(false); }}
                  />
                </div>
                {authError && (
                  <p className="text-red-500 text-xs mt-2 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Invalid Access Code. Try "1234"
                  </p>
                )}
              </div>
              <div className="flex gap-3">
                <button 
                  type="button"
                  onClick={() => setAuthTarget(null)}
                  className="flex-1 py-3 px-4 rounded-xl bg-slate-100 text-slate-600 font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-3 px-4 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 transition-colors shadow-md hover:shadow-lg"
                >
                  Verify Access
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedDoctor) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
             <h1 className="text-3xl font-bold text-slate-900">Clinic Overview</h1>
             <p className="text-slate-500 mt-2">Select a doctor's cabin to manage their queue.</p>
          </div>
          <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2">
            <LayoutGrid className="w-5 h-5" />
            All Departments
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
           {DOCTORS.map((doc) => {
             const docApps = appointments.filter(a => a.doctor === doc.name);
             const waiting = docApps.filter(a => a.status === 'waiting').length;
             const emergencies = docApps.filter(a => a.status === 'waiting' && a.isEmergency).length;
             const consulting = docApps.filter(a => a.status === 'consulting').length;
             
             const msgCount = messages.filter(m => m.receiverId === doc.id).length;

             return (
               <div 
                 key={doc.id} 
                 onClick={() => handleDoctorClick(doc)} 
                 className={`p-6 rounded-xl border shadow-sm hover:shadow-md transition-all cursor-pointer group relative ${emergencies > 0 ? 'bg-red-50 border-red-200 ring-1 ring-red-200' : 'bg-white border-slate-200 hover:border-blue-200'}`}
               >
                 {msgCount > 0 && (
                   <div className="absolute -top-2 -right-2 bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shadow-md">
                     {msgCount > 9 ? '9+' : msgCount}
                   </div>
                 )}

                 <div className="flex justify-between items-start mb-4">
                   <div className={`p-3 rounded-lg transition-colors ${emergencies > 0 ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600 group-hover:bg-blue-600 group-hover:text-white'}`}>
                     {emergencies > 0 ? <Siren className="w-6 h-6 animate-pulse" /> : <Stethoscope className="w-6 h-6" />}
                   </div>
                   <div className="bg-slate-50 px-3 py-1 rounded-full text-xs font-bold text-slate-500 uppercase tracking-wider">
                     Cabin {doc.id.toUpperCase()}
                   </div>
                 </div>
                 
                 <h3 className="text-xl font-bold text-slate-900 mb-1">{doc.name}</h3>
                 <p className="text-slate-500 text-sm mb-6">{doc.specialty}</p>

                 <div className="grid grid-cols-2 gap-4">
                    <div className={`${emergencies > 0 ? 'bg-red-100' : 'bg-orange-50'} p-3 rounded-lg`}>
                      <div className={`text-xs font-bold uppercase ${emergencies > 0 ? 'text-red-600' : 'text-orange-600'}`}>Waiting</div>
                      <div className={`text-2xl font-bold ${emergencies > 0 ? 'text-red-700' : 'text-orange-700'}`}>{waiting}</div>
                    </div>
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <div className="text-xs text-blue-600 font-bold uppercase">Consulting</div>
                      <div className="text-2xl font-bold text-blue-700">{consulting}</div>
                    </div>
                 </div>
                 {emergencies > 0 && (
                   <div className="mt-4 text-xs text-center font-bold text-red-600 animate-pulse bg-red-100 py-1 rounded">
                     ⚠️ Emergency Waiting
                   </div>
                 )}
               </div>
             );
           })}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="bg-white border-b border-slate-200 px-4 py-4 sm:px-8 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setSelectedDoctor(null)}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{selectedDoctor.name}</h2>
            <p className="text-sm text-slate-500">{selectedDoctor.specialty} • Queue Management</p>
          </div>
        </div>
        <div className="hidden sm:block text-xs bg-green-100 text-green-800 px-3 py-1 rounded-full font-medium">
          ● Live System Active
        </div>
      </div>
      
      <DoctorQueueBoard 
        doctorName={selectedDoctor.name} 
        appointments={appointments} 
        onUpdateStatus={onUpdateStatus} 
        doctor={selectedDoctor}
        messages={messages}
        onSendMessage={onSendMessage}
      />
    </div>
  );
}

function DoctorQueueBoard({ doctorName, appointments, onUpdateStatus, doctor, messages, onSendMessage }) {
  const [activeTab, setActiveTab] = useState('queue');

  const filteredAppointments = useMemo(() => {
    return appointments.filter(a => a.doctor === doctorName);
  }, [appointments, doctorName]);

  const waiting = useMemo(() => {
    return filteredAppointments
      .filter(a => a.status === 'waiting')
      .sort((a, b) => {
        if (a.isEmergency === b.isEmergency) {
          return a.timestamp - b.timestamp;
        }
        return a.isEmergency ? -1 : 1;
      });
  }, [filteredAppointments]);

  const consulting = useMemo(() => filteredAppointments.filter(a => a.status === 'consulting'), [filteredAppointments]);
  const completed = useMemo(() => filteredAppointments.filter(a => a.status === 'completed'), [filteredAppointments]);

  const handleQueueAction = async () => {
    if (consulting.length > 0) {
      await onUpdateStatus(consulting[0].id, 'completed');
    }
    if (waiting.length > 0) {
      await onUpdateStatus(waiting[0].id, 'consulting');
    }
  };

  const stats = [
    { label: 'Waiting', value: waiting.length, color: 'text-orange-600', bg: 'bg-orange-50' },
    { label: 'Consulting', value: consulting.length, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Completed', value: completed.length, color: 'text-green-600', bg: 'bg-green-50' },
  ];

  // SMART BUTTON LOGIC
  let actionLabel = "Queue Empty";
  let ActionIcon = UserPlus;
  let btnColor = "bg-slate-200 text-slate-400 cursor-not-allowed";
  let isDisabled = true;

  if (consulting.length > 0 && waiting.length > 0) {
    actionLabel = "Finish Current & Call Next";
    ActionIcon = ArrowRightCircle; 
    btnColor = "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer";
    isDisabled = false;
  } else if (consulting.length === 0 && waiting.length > 0) {
    actionLabel = "Call Next Patient";
    ActionIcon = UserPlus;
    btnColor = "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer";
    isDisabled = false;
  } else if (consulting.length > 0 && waiting.length === 0) {
    actionLabel = "Finish Current Visit";
    ActionIcon = CheckCircle;
    btnColor = "bg-green-600 hover:bg-green-700 text-white cursor-pointer";
    isDisabled = false;
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] bg-slate-50 overflow-hidden flex-col">
      <div className="px-8 pt-6 pb-0 flex gap-4 border-b border-slate-200 bg-slate-50">
        <button 
          onClick={() => setActiveTab('queue')}
          className={`pb-3 px-2 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'queue' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <Users className="w-4 h-4" /> Queue
        </button>
        <button 
          onClick={() => setActiveTab('messages')}
          className={`pb-3 px-2 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'messages' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <MessageSquare className="w-4 h-4" /> Messages
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-8">
        {activeTab === 'messages' ? (
          <DoctorInbox doctor={doctor} messages={messages} onSendMessage={onSendMessage} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-4 mb-8">
              {stats.map((s, i) => (
                <div key={i} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                  <div className="text-sm font-medium text-slate-500 mb-1">{s.label}</div>
                  <div className={`text-3xl font-bold ${s.color}`}>{s.value}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-[500px] xl:h-[600px]">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-orange-50 rounded-t-xl">
                  <h3 className="font-bold text-orange-800 flex items-center gap-2">
                    <Clock className="w-5 h-5" /> Waiting Room
                  </h3>
                  <span className="bg-white text-orange-800 text-xs font-bold px-2 py-1 rounded-full shadow-sm">{waiting.length}</span>
                </div>
                
                <div className="p-4 pb-0">
                    <button 
                      onClick={handleQueueAction}
                      disabled={isDisabled}
                      className={`w-full py-3 px-4 font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all ${btnColor}`}
                    >
                      <ActionIcon className="w-5 h-5" />
                      {actionLabel}
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {waiting.length === 0 && <EmptyState msg="No patients waiting" />}
                  {waiting.map(pt => (
                    <PatientCard 
                      key={pt.id} 
                      data={pt} 
                      actionLabel="Call In"
                      actionColor="blue"
                      onAction={() => onUpdateStatus(pt.id, 'consulting')}
                      secondaryAction={
                        <button 
                            onClick={() => onUpdateStatus(pt.id, 'cancelled')}
                            className="text-xs text-red-400 hover:text-red-600"
                        >
                          Cancel
                        </button>
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-[500px] xl:h-[600px]">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-blue-50 rounded-t-xl">
                  <h3 className="font-bold text-blue-800 flex items-center gap-2">
                    <Stethoscope className="w-5 h-5" /> In Consultation
                  </h3>
                  <span className="bg-white text-blue-800 text-xs font-bold px-2 py-1 rounded-full shadow-sm">{consulting.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {consulting.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-40 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl">
                        <Stethoscope className="w-8 h-8 mb-2 opacity-20" />
                        <span className="text-sm mb-3">Room Empty</span>
                    </div>
                  )}
                  {consulting.map(pt => (
                    <PatientCard 
                      key={pt.id} 
                      data={pt} 
                      actionLabel="Finish"
                      actionColor="green"
                      isActive={true}
                      onAction={() => onUpdateStatus(pt.id, 'completed')}
                    />
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-[500px] xl:h-[600px]">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-green-50 rounded-t-xl">
                  <h3 className="font-bold text-green-800 flex items-center gap-2">
                    <CheckCircle className="w-5 h-5" /> Completed
                  </h3>
                  <span className="bg-white text-green-800 text-xs font-bold px-2 py-1 rounded-full shadow-sm">{completed.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {completed.length === 0 && <EmptyState msg="No completed visits yet" />}
                  {completed.map(pt => (
                    <div key={pt.id} className="p-4 rounded-xl border border-green-100 bg-green-50 hover:shadow-md transition-all">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <div className="font-bold text-slate-800 text-lg">{pt.name}</div>
                                <div className="text-xs text-slate-500">Token #{pt.tokenNumber}</div>
                            </div>
                            <div className="bg-green-200 text-green-800 text-xs px-2 py-1 rounded-full flex items-center gap-1">
                                <CheckCircle className="w-3 h-3" /> Done
                            </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-green-100 text-center">
                             <p className="text-sm font-medium text-green-700 italic flex items-center justify-center gap-2">
                                "Thank you, {pt.name}!" <Smile className="w-4 h-4" />
                             </p>
                             <p className="text-xs text-green-600 mt-1 uppercase tracking-wider font-bold">Visit Again</p>
                        </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function PatientCard({ data, actionLabel, actionColor, onAction, isActive, secondaryAction, showDoctor, disabled }) {
  const btnColors = {
    blue: "bg-blue-600 hover:bg-blue-700 text-white",
    green: "bg-green-600 hover:bg-green-700 text-white"
  };

  const isEmergency = data.isEmergency && !isActive; 

  return (
    <div className={`p-4 rounded-xl border transition-all ${
      isActive 
        ? 'bg-blue-50 border-blue-200 shadow-md scale-[1.02]' 
        : isEmergency 
          ? 'bg-red-50 border-red-300 shadow-md ring-2 ring-red-100' 
          : 'bg-white border-slate-200 shadow-sm'
    }`}>
      <div className="flex justify-between items-start mb-2">
        <div className="flex items-center gap-2">
          <span className={`inline-block px-2 py-1 rounded text-xs font-bold ${isEmergency ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}>
            #{data.tokenNumber}
          </span>
          {isEmergency && (
            <div className="flex items-center gap-1 text-xs text-red-600 font-bold animate-pulse">
               <div className="w-2 h-2 rounded-full bg-red-600"></div>
               EMERGENCY
            </div>
          )}
        </div>
        <span className="text-xs text-slate-400">
          {data.timestamp instanceof Date ? data.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
        </span>
      </div>
      
      <h4 className="font-bold text-lg text-slate-900 mb-1">{data.name}</h4>
      <div className="text-sm text-slate-500 mb-2 flex flex-col gap-1">
        <span>{data.phone}</span>
        {showDoctor && (
          <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded w-fit text-xs font-medium">
            {data.doctor || 'General'}
          </span>
        )}
      </div>
      
      {data.symptoms && (
        <div className="bg-white/50 p-2 rounded border border-slate-100 text-xs text-slate-600 mb-3">
          <span className="font-semibold">Note:</span> {data.symptoms}
        </div>
      )}

      <div className="flex items-center gap-3 mt-2">
        <button 
          onClick={onAction}
          disabled={disabled}
          className={`flex-1 py-2 px-3 rounded-lg text-sm font-semibold transition-colors ${
            disabled 
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
              : isEmergency 
                ? 'bg-red-600 hover:bg-red-700 text-white' 
                : btnColors[actionColor]
          }`}
        >
          {actionLabel}
        </button>
        {secondaryAction}
      </div>
    </div>
  );
}

function EmptyState({ msg }) {
  return (
    <div className="flex flex-col items-center justify-center h-40 text-slate-400">
      <LogOut className="w-8 h-8 mb-2 opacity-20" />
      <span className="text-sm">{msg}</span>
    </div>
  );
}