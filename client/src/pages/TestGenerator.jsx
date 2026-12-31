import axios from 'axios'
import API_BASE_URL from '../config/api'
import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import PlanUsageBadge from '../components/PlanUsageBadge';
import { fetchSubscriptionLifecycle } from '../utils/subscriptionLock';

export default function TestGenerator() {
    const [readOnly, setReadOnly] = useState(false);
    useEffect(() => {
        fetchSubscriptionLifecycle().then((life) => {
            if (life.softLock || life.expired || life.pastGrace || life.blocked) setReadOnly(true);
        });
    }, []);
    const [sections, setSections] = useState(() => {
        const defaults = [
            { id: 1, type: 'mcq', heading: 'Q1. Choose the correct option.', attemptCount: '', items: [] },
            { id: 2, type: 'short', heading: 'Q2. Answer the following short questions.', attemptCount: '', items: [] },
            { id: 3, type: 'long', heading: 'Q3. Answer the following long questions.', items: [] }
        ];
        try {
            const saved = localStorage.getItem('vends_paper_sections');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length) return parsed;
            }
        } catch (_) {}
        return defaults;
    });

    const [meta, setMeta] = useState({
        schoolName: 'Synapse EduCore GROUP OF COLLEGES',
        examName: 'Class Test Series 2026',
        subjectName: 'Physics',
        className: '12th / F.Sc',
        timeAllowed: '45 Minutes'
    });

    const [selectedSectionId, setSelectedSectionId] = useState(1);
    const [mcqInput, setMcqInput] = useState({ stmt: '', urdu: '', a: '', b: '', c: '', d: '' });
    const [shortInput, setShortInput] = useState('');
    const [shortUrdu, setShortUrdu] = useState('');
    const [longInput, setLongInput] = useState({ stmt: '', ptA: '', marksA: '', ptB: '', marksB: '' });
    const [examDate] = useState(new Date().toLocaleDateString('en-GB'));
    const [logoUrl, setLogoUrl] = useState('');
    const [wmMode, setWmMode] = useState('text');
    const [wmLogoUrl, setWmLogoUrl] = useState('');
    const handleLogoFile = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => setLogoUrl(r.result);
        r.readAsDataURL(f);
    };
    const handleWmLogoFile = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => { setWmLogoUrl(r.result); setWmMode('logo'); };
        r.readAsDataURL(f);
    };
    const [paperTemplate, setPaperTemplate] = useState(() => {
        try { return localStorage.getItem('se_paper_template') || 'simple'; } catch { return 'simple'; }
    });
    useEffect(() => {
        try { localStorage.setItem('se_paper_template', paperTemplate); } catch (_) {}
    }, [paperTemplate]);

    useEffect(() => {
        if (readOnly) return; localStorage.setItem('vends_paper_sections', JSON.stringify(sections));
    }, [sections]);

    const handleMetaChange = (e) => {
        setMeta({ ...meta, [e.target.name]: e.target.value });
    };

    const addNewSection = (type) => {
        const nextId = sections.length > 0 ? Math.max(...sections.map(s => s.id)) + 1 : 1;
        let defaultHeading = `Q${nextId}. `;
        if (type === 'mcq') defaultHeading += 'Choose the correct option.';
        if (type === 'short') defaultHeading += 'Answer the following short questions.';
        if (type === 'long') defaultHeading += 'Answer the following long questions.';

        const newSec = { id: nextId, type, heading: defaultHeading, attemptCount: '', items: [] };
        setSections([...sections, newSec]);
        setSelectedSectionId(nextId);
    };

    const removeSection = (id) => {
        if (sections.length <= 1) return alert("At least one section must remain active.");
        if (window.confirm("Delete this section completely?")) {
            setSections(sections.filter(s => s.id !== id));
        }
    };

    const updateSectionMeta = (id, field, value) => {
        setSections(sections.map(s => s.id === id ? { ...s, [field]: value } : s));
    };

    const addItemToSection = (...args) => {
        if (readOnly) {
            alert('Plan ended — adding new questions is locked. Load a saved paper to print only.');
            return;
        }
        return _addItemToSection(...args);
    };
    const _addItemToSection = () => {
        setSections(sections.map(sec => {
            if (sec.id !== parseInt(selectedSectionId)) return sec;

            if (sec.type === 'mcq') {
                if (!mcqInput.stmt || !mcqInput.a) return sec;
                const updated = { ...sec, items: [...sec.items, mcqInput] };
                setMcqInput({ stmt: '', urdu: '', a: '', b: '', c: '', d: '' });
                return updated;
            }
            if (sec.type === 'short') {
                if (!shortInput) return sec;
                const updated = { ...sec, items: [...sec.items, shortInput] };
                setShortInput(''); setShortUrdu('');
                return updated;
            }
            if (sec.type === 'long') {
                if (!longInput.stmt) return sec;
                const updated = {
                    ...sec,
                    items: [...sec.items, {
                        stmt: longInput.stmt,
                        ptA: longInput.ptA,
                        marksA: parseInt(longInput.marksA) || 0,
                        ptB: longInput.ptB,
                        marksB: parseInt(longInput.marksB) || 0
                    }]
                };
                setLongInput({ stmt: '', ptA: '', marksA: '', ptB: '', marksB: '' });
                return updated;
            }
            return sec;
        }));
    };

    const clearAllData = () => {
        if (readOnly) {
            alert('Plan ended — reset is locked during grace.');
            return;
        }
        if (window.confirm("Reset entire canvas? This will clear all items.")) {
            setSections([
                { id: 1, type: 'mcq', heading: 'Q1. Choose the correct option.', attemptCount: '', items: [] },
                { id: 2, type: 'short', heading: 'Q2. Answer the following short questions.', attemptCount: '', items: [] },
                { id: 3, type: 'long', heading: 'Q3. Answer the following long questions.', items: [] }
            ]);
            setSelectedSectionId(1);
        }
    };

    let aggregateScore = 0;
    const computedSections = sections.map(sec => {
        let sectionMarks = 0;
        if (sec.type === 'mcq') {
            sectionMarks = sec.items.length * 1;
        } else if (sec.type === 'short') {
            let attempt = parseInt(sec.attemptCount);
            if (isNaN(attempt) || attempt <= 0 || attempt > sec.items.length) {
                attempt = sec.items.length;
            }
            sectionMarks = attempt * 2;
        } else if (sec.type === 'long') {
            sectionMarks = sec.items.reduce((sum, item) => sum + (item.marksA || 0) + (item.marksB || 0), 0);
        }
        aggregateScore += sectionMarks;
        return { ...sec, calculatedMarks: sectionMarks };
    });

    const currentActiveType = sections.find(s => s.id === parseInt(selectedSectionId))?.type || 'mcq';

    const SAVED_KEY = 'vends_saved_papers';
    const listSavedPapers = () => {
        try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch { return []; }
    };
    const saveNamedPaper = async () => {
        if (readOnly) {
            alert('Plan ended — saving new papers is locked during grace. You can load a previously saved paper and print it.');
            return;
        }
        const name = window.prompt('Save paper as (name):');
        if (!name || !name.trim()) return;
        const entry = {
            id: Date.now(),
            name: name.trim(),
            savedAt: new Date().toISOString(),
            sections,
            meta,
            paperTemplate,
        };
        const all = listSavedPapers().filter((p) => p.name !== entry.name);
        all.unshift(entry);
        try {
          const token = localStorage.getItem('authToken');
          await axios.post(
            `${API_BASE_URL}/plan-usage/consume`,
            { metric: 'test_generator', amount: 1 },
            { headers: { Authorization: `Bearer ${token}` } }
          );
        } catch (err) {
          const msg = err.response?.data?.error || err.message || 'Test generator limit reached';
          alert(msg);
          return;
        }
        localStorage.setItem(SAVED_KEY, JSON.stringify(all.slice(0, 20)));
        alert('Paper saved: ' + entry.name);
    };
    const loadNamedPaper = () => {
        const all = listSavedPapers();
        if (!all.length) { alert('No saved papers yet.'); return; }
        const names = all.map((p, i) => `${i + 1}. ${p.name}`).join('\n');
        const pick = window.prompt('Load paper number:\n' + names);
        const idx = Number(pick) - 1;
        if (!all[idx]) { alert('Invalid selection'); return; }
        const paper = all[idx];
        if (paper.sections) setSections(paper.sections);
        if (paper.meta) setMeta(paper.meta);
        if (paper.paperTemplate) setPaperTemplate(paper.paperTemplate);
    };
    const exportPaperJson = () => {
        const data = { exportedAt: new Date().toISOString(), sections, meta };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `test-paper-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };


return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--app-bg)', color: 'var(--app-text)', fontFamily: 'Inter, system-ui, sans-serif' }}>
        
        {/* Fixed sidebar (drawer on mobile via Sidebar component) */}
        <div className="no-print">
          <Sidebar />
        </div>

        <style>{`
            .board-row { display: flex; gap: 12px; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
            .board-row .en { flex: 1; text-align: left; }
            .board-row .ur { flex: 1; text-align: right; direction: rtl; font-family: 'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif; }
            .template-badge { font-size: 11px; color: #64748b; margin-bottom: 6px; }
            .tg-watermark { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 90%; display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:0; overflow: visible; }
            .tg-watermark span { font-size: clamp(28px, 4.5vw, 52px); font-weight: 800; color: rgba(15,23,42,0.1); transform: rotate(-30deg); white-space: nowrap; text-transform: uppercase; line-height: 1.2; }
            .tg-watermark img { max-width: 220px; max-height: 220px; opacity: 0.12; transform: rotate(-25deg); object-fit: contain; }
            .printable-paper-area { position: relative; overflow: visible; min-height: 420px; }
            .printable-paper-inner { position: relative; z-index: 1; }
            @media print {
                .no-print { display: none !important; }
                body { background: #fff !important; padding: 0 !important; }
                .sheet-container { padding: 0 !important; max-width: 100% !important; margin: 0 !important; }
                .printable-paper-area { border: none !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
            }
            .vends-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); padding: 16px; margin-bottom: 16px; }
            .vends-input { padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; width: 100%; box-sizing: border-box; transition: border 0.2s; background: #fff; color: #000; }
            html[data-scheme="dark"] .vends-card { background: var(--app-card) !important; border-color: var(--app-border) !important; color: var(--app-text) !important; }
            html[data-scheme="dark"] .vends-input { background: var(--app-input-bg) !important; color: var(--app-text) !important; border-color: var(--app-border) !important; }
            html[data-scheme="dark"] .no-print[style] { }

            .vends-input:focus { border-color: #0284c7; outline: none; }
            .vends-label { font-size: 12px; font-weight: 600; color: #475569; margin-bottom: 4px; display: block; }
            .vends-btn { background: #0284c7; color: #fff; padding: 8px 14px; border: none; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer; transition: background 0.2s; }
            .vends-btn:hover { background: #0369a1; }
            .question-row-line { display: flex; justify-content: space-between; border-bottom: 1px solid #000; padding-bottom: 2px; font-size: 13px; font-weight: bold; margin-top: 20px; text-transform: uppercase; color: #000; }
        `}</style>

        {/* Main Workspace - Controlled sizing layout */}
        <div className="sheet-container app-main" style={{ flexGrow: 1, padding: '20px', boxSizing: 'border-box', overflowY: 'auto', width: '100%', maxWidth: '100%' }}>
          <div className="no-print" style={{ marginBottom: 12 }}>
            <PlanUsageBadge metric="test_generator" label="Tests this month" />
          </div>
            
            {readOnly && (
              <div className="no-print" style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 10, padding: '10px 14px', marginBottom: 14, textAlign: 'center', fontSize: 13, fontWeight: 600, color: '#92400e' }}>
                Plan ended — read-only: load a previously saved paper and print. New questions and saves are locked.
              </div>
            )}
            
            
            <div className="no-print" style={{ background: 'var(--app-card)', border: '1px solid var(--app-border)', borderRadius: 12, padding: 14, marginBottom: 16, color: 'var(--app-text)' }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8, color: '#0f172a' }}>Paper template (Standard / Premium)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  { id: 'simple', label: 'Simple school test' },
                  { id: 'board', label: 'Board bilingual (EN + UR)' },
                  { id: 'mcq', label: 'Objective / MCQ only' },
                  { id: 'subjective', label: 'Subjective focus' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => setPaperTemplate(opt.id)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: paperTemplate === opt.id ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      background: paperTemplate === opt.id ? '#e0f2fe' : '#fff',
                      fontWeight: 600,
                      fontSize: 12,
                      color: '#0f172a',
                      cursor: readOnly ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: 11, color: '#64748b', marginTop: 8, marginBottom: 0 }}>
                Board template prints English on the left and Urdu line on the right when you fill Urdu text on items. Best for Physics, Chemistry, Biology, Math, Pak Studies, Islamiyat.
              </p>
            </div>

            <div className="no-print" style={{ background: 'var(--app-card)', border: '1px solid var(--app-border)', borderRadius: 12, padding: 14, marginBottom: 16, color: 'var(--app-text)' }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Logo & watermark (optional)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
                <label style={{ fontSize: 12 }}>Header logo<br/><input type="file" accept="image/*,.svg" onChange={handleLogoFile} disabled={readOnly} /></label>
                <div style={{ fontSize: 12 }}>
                  Watermark:
                  <label style={{ marginLeft: 8 }}><input type="radio" checked={wmMode==='text'} onChange={() => setWmMode('text')} /> School name</label>
                  <label style={{ marginLeft: 8 }}><input type="radio" checked={wmMode==='logo'} onChange={() => setWmMode('logo')} /> Logo file</label>
                  <label style={{ marginLeft: 8 }}><input type="radio" checked={wmMode==='off'} onChange={() => setWmMode('off')} /> Off</label>
                  {wmMode==='logo' && <div style={{ marginTop: 6 }}><input type="file" accept="image/*,.svg" onChange={handleWmLogoFile} disabled={readOnly} /></div>}
                </div>
              </div>
            </div>

<div className="no-print">
                <div className="vends-card" style={{ borderLeft: '5px solid #0284c7' }}>
                    <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>📄 Real Web Paper Configuration Panel</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
                        <div><span className="vends-label">School/College Name</span><input type="text" name="schoolName" value={meta.schoolName} onChange={handleMetaChange} className="vends-input" /></div>
                        <div><span className="vends-label">Exam Title</span><input type="text" name="examName" value={meta.examName} onChange={handleMetaChange} className="vends-input" /></div>
                        <div><span className="vends-label">Subject</span><input type="text" name="subjectName" value={meta.subjectName} onChange={handleMetaChange} className="vends-input" /></div>
                        <div><span className="vends-label">Class Target</span><input type="text" name="className" value={meta.className} onChange={handleMetaChange} className="vends-input" /></div>
                        <div><span className="vends-label">Allowed Time Duration</span><input type="text" name="timeAllowed" value={meta.timeAllowed} onChange={handleMetaChange} className="vends-input" /></div>
                        <div><span className="vends-label" style={{ color: '#0284c7' }}>Total Computed Marks</span><input type="text" value={aggregateScore} readOnly className="vends-input" style={{ background: '#f1f5f9', fontWeight: '700', color: '#0284c7' }} /></div>
                    </div>
                </div>

                <div className="vends-card">
                    <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#0f172a' }}>🗂️ Step 1: Manage Board Paper Sections</h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                        <button onClick={() => addNewSection('mcq')} className="vends-btn" style={{ background: '#0284c7' }}>+ Add MCQ Section</button>
                        <button onClick={() => addNewSection('short')} className="vends-btn" style={{ background: '#0d9488' }}>+ Add Short Section</button>
                        <button onClick={() => addNewSection('long')} className="vends-btn" style={{ background: '#ea580c' }}>+ Add Long Section</button>
                    </div>

                    <div style={{ background: 'var(--app-card-2)', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <span className="vends-label">Select Active Section to Edit & Customize Instruction Heading Line:</span>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {sections.map((sec) => (
                                <div key={sec.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', background: 'var(--app-card)', padding: '8px', borderRadius: '6px', border: '1px solid var(--app-border)' }}>
                                    <input type="radio" checked={parseInt(selectedSectionId) === sec.id} onChange={() => setSelectedSectionId(sec.id)} name="activeSectionRadio" />
                                    <span style={{ fontSize: '11px', fontWeight: 'bold', minWidth: '60px', textTransform: 'uppercase', color: '#475569' }}>[{sec.type}]</span>
                                    <input type="text" value={sec.heading} onChange={(e) => updateSectionMeta(sec.id, 'heading', e.target.value)} className="vends-input" style={{ fontSize: '12px', padding: '5px 8px' }} />
                                    
                                    {sec.type === 'short' && (
                                        <input type="number" value={sec.attemptCount} onChange={(e) => updateSectionMeta(sec.id, 'attemptCount', e.target.value)} placeholder="Questions" className="vends-input" style={{ width: '100px', fontSize: '12px', padding: '5px 8px' }} />
                                    )}
                                    <button onClick={() => removeSection(sec.id)} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px' }}>Remove</button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                    <div className="vends-card">
                        <h4 style={{ margin: '0 0 12px 0', color: '#0284c7' }}>✍️ Step 2: Insert Question Content into Selected Section</h4>
                        <p style={{ margin: '-8px 0 15px 0', fontSize: '13px', color: '#64748b' }}>
                            Currently inserting items into: <strong>{sections.find(s => s.id === parseInt(selectedSectionId))?.heading || 'None Selected'}</strong>
                        </p>

                        {currentActiveType === 'mcq' && (
                            <div>
                                <input type="text" placeholder="Objective Question Statement Text" value={mcqInput.stmt} onChange={(e) => setMcqInput({...mcqInput, stmt: e.target.value})} className="vends-input" />
                                {paperTemplate === 'board' && (
                                  <input type="text" placeholder="Urdu (optional)" value={mcqInput.urdu || ''} onChange={(e) => setMcqInput({...mcqInput, urdu: e.target.value})} className="vends-input" style={{ marginTop: 6, direction: 'rtl' }} />
                                )}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: 8 }}>
                                    <input type="text" placeholder="Option (A)" value={mcqInput.a} onChange={(e) => setMcqInput({...mcqInput, a: e.target.value})} className="vends-input" />
                                    <input type="text" placeholder="Option (B)" value={mcqInput.b} onChange={(e) => setMcqInput({...mcqInput, b: e.target.value})} className="vends-input" />
                                    <input type="text" placeholder="Option (C)" value={mcqInput.c} onChange={(e) => setMcqInput({...mcqInput, c: e.target.value})} className="vends-input" />
                                    <input type="text" placeholder="Option (D)" value={mcqInput.d} onChange={(e) => setMcqInput({...mcqInput, d: e.target.value})} className="vends-input" />
                                </div>
                            </div>
                        )}

                        {currentActiveType === 'short' && (
                            <div style={{ marginBottom: '10px' }}>
                                <input type="text" placeholder="Enter Short Question Statement Text..." value={shortInput} onChange={(e) => setShortInput(e.target.value)} className="vends-input" />
                                {paperTemplate === 'board' && (
                                  <input type="text" placeholder="Urdu (optional)" value={shortUrdu} onChange={(e) => setShortUrdu(e.target.value)} className="vends-input" style={{ marginTop: 6, direction: 'rtl' }} />
                                )}
                            </div>
                        )}

                        {currentActiveType === 'long' && (
                            <div>
                                <input type="text" placeholder="Main Long Topic Context/Statement" value={longInput.stmt} onChange={(e) => setLongInput({...longInput, stmt: e.target.value})} className="vends-input" style={{ marginBottom: '8px' }} />
                                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 2fr 1fr', gap: '8px', marginBottom: '10px' }}>
                                    <input type="text" placeholder="Part (a) Text Content" value={longInput.ptA} onChange={(e) => setLongInput({...longInput, ptA: e.target.value})} className="vends-input" />
                                    <input type="number" placeholder="Marks" value={longInput.marksA} onChange={(e) => setLongInput({...longInput, marksA: e.target.value})} className="vends-input" />
                                    <input type="text" placeholder="Part (b) Text Content" value={longInput.ptB} onChange={(e) => setLongInput({...longInput, ptB: e.target.value})} className="vends-input" />
                                    <input type="number" placeholder="Marks" value={longInput.marksB} onChange={(e) => setLongInput({...longInput, marksB: e.target.value})} className="vends-input" />
                                </div>
                            </div>
                        )}

                        <button onClick={addItemToSection} disabled={readOnly} className="vends-btn" style={readOnly ? { opacity: 0.5 } : undefined}>Confirm & Add Item</button>
                    </div>

                    
                    <button type="button" onClick={saveNamedPaper} disabled={readOnly} className="vends-btn no-print" style={{ width: '100%', padding: '12px', fontSize: '14px', background: '#0284c7', marginBottom: '8px', opacity: readOnly ? 0.5 : 1 }}>💾 Save Paper</button>
                    <button type="button" onClick={loadNamedPaper} className="vends-btn no-print" style={{ width: '100%', padding: '12px', fontSize: '14px', background: '#0d9488', marginBottom: '8px' }}>📂 Load Saved</button>
                    <button type="button" onClick={() => window.print()} className="vends-btn no-print" style={{ width: '100%', padding: '14px', fontSize: '16px', background: '#0f172a', marginBottom: '25px' }}>🖨️ Execute Print Commands</button>
                </div>

                <div className="printable-paper-area" style={{ background: 'var(--app-card)', padding: '30px', borderRadius: '8px', border: '1px solid #cbd5e1', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', overflow: 'visible' }}>
                    {wmMode === 'text' && meta.schoolName && (
                      <div className="tg-watermark" aria-hidden><span>{meta.schoolName}</span></div>
                    )}
                    {wmMode === 'logo' && wmLogoUrl && (
                      <div className="tg-watermark" aria-hidden><img src={wmLogoUrl} alt="" /></div>
                    )}
                    <div className="printable-paper-inner">
                    <div style={{ textAlign: 'center', borderBottom: '3px double #000', paddingBottom: '10px', marginBottom: '20px', color: '#000' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                          {logoUrl ? <img src={logoUrl} alt="Logo" style={{ width: 64, height: 64, objectFit: 'contain' }} /> : null}
                          <div style={{ flex: 1, textAlign: 'center' }}>
                        <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0, textTransform: 'uppercase', color: '#000' }}>{meta.schoolName}</h2>
                        <div className="template-badge no-print">Template: {paperTemplate}</div>
                        <div style={{ fontSize: '15px', fontWeight: '700', margin: '4px 0 0 0', textTransform: 'uppercase', color: '#000' }}>{meta.examName}</div>
                          </div>
                        </div>
                        
                        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '10px' }}>
                            <tbody>
                                <tr>
                                    <td style={{ border: '1px solid #000', padding: '6px 12px', fontWeight: 'bold', fontSize: '13px', color: '#000' }}>Subject: <span style={{ fontWeight: 'normal' }}>{meta.subjectName}</span></td>
                                    <td style={{ border: '1px solid #000', padding: '6px 12px', fontWeight: 'bold', fontSize: '13px', color: '#000' }}>Class: <span style={{ fontWeight: 'normal' }}>{meta.className}</span></td>
                                    <td style={{ border: '1px solid #000', padding: '6px 12px', fontWeight: 'bold', fontSize: '13px', color: '#000' }}>Marks: <span style={{ fontWeight: 'bold' }}>{aggregateScore}</span></td>
                                    <td style={{ border: '1px solid #000', padding: '6px 12px', fontWeight: 'bold', fontSize: '13px', color: '#000' }}>Time: <span style={{ fontWeight: 'normal' }}>{meta.timeAllowed}</span></td>
                                </tr>
                                <tr>
                                    <td colSpan="2" style={{ border: '1px solid #000', padding: '6px 12px', fontWeight: 'bold', fontSize: '13px', color: '#000' }}>Student Name: ___________________________</td>
                                    <td colSpan="2" style={{ border: '1px solid #000', padding: '6px 12px', fontWeight: 'bold', fontSize: '13px', color: '#000' }}>Date: <span style={{ fontWeight: 'normal' }}>{examDate}</span></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    
                    {computedSections.map((sec) => {
                        if (!sec.items || sec.items.length === 0) return null;
                        return (
                            <div key={sec.id} style={{ marginBottom: '20px', color: '#000' }}>
                                <div className="question-row-line">
                                    <span>{sec.heading}</span>
                                    {sec.type === 'mcq' && <span>Marks: {sec.calculatedMarks} ({sec.items.length} x 1)</span>}
                                    {sec.type === 'short' && (
                                        <span>Marks: {sec.calculatedMarks} ({sec.attemptCount || sec.items.length} x 2)</span>
                                    )}
                                    {sec.type === 'long' && <span>Marks: {sec.calculatedMarks}</span>}
                                </div>

                                {sec.type === 'mcq' && (
                                    <div style={{ marginTop: '10px' }}>
                                        {sec.items.map((m, idx) => (
                                            <div key={idx} style={{ fontWeight: 'bold', marginBottom: '12px', fontSize: '14px', color: '#000' }}>
                                                ({idx + 1}) {m.stmt}
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px', marginTop: '4px', fontWeight: 'normal', fontSize: '13px', paddingLeft: '15px' }}>
                                                    <div><strong>(A)</strong> {m.a}</div>
                                                    <div><strong>(B)</strong> {m.b}</div>
                                                    <div><strong>(C)</strong> {m.c}</div>
                                                    <div><strong>(D)</strong> {m.d}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {sec.type === 'short' && (
                                    <ol style={{ paddingLeft: '25px', margin: '10px 0 0 0', fontSize: '14px', fontWeight: 'bold', color: '#000' }}>
                                        {sec.items.map((s, idx) => (
                                            <li key={idx} style={{ marginBottom: '6px', color: '#000' }}>{s}</li>
                                        ))}
                                    </ol>
                                )}

                                {sec.type === 'long' && (
                                    <ol style={{ listStyleType: 'none', paddingLeft: 0, fontSize: '14px', fontWeight: 'bold', margin: '10px 0 0 0', color: '#000' }}>
                                        {sec.items.map((l, idx) => (
                                            <li key={idx} style={{ marginTop: '10px', color: '#000' }}>
                                                • {l.stmt}
                                                {l.ptA && <div style={{ fontWeight: 'normal', marginLeft: '20px', fontSize: '13px', marginTop: '4px' }}><strong>(a)</strong> {l.ptA} <span style={{ float: 'right' }}>({l.marksA})</span></div>}
                                                {l.ptB && <div style={{ fontWeight: 'normal', marginLeft: '20px', fontSize: '13px', marginTop: '4px' }}><strong>(b)</strong> {l.ptB} <span style={{ float: 'right' }}>({l.marksB})</span></div>}
                                            </li>
                                        ))}
                                    </ol>
                                )}
                            </div>
                        );
                    })}

                    </div>
                </div>

                <button className="no-print vends-btn" onClick={clearAllData} style={{ background: '#dc2626', fontSize: '12px', marginTop: '20px' }}>Reset Workspace Canvas</button>
            </div>
        </div>
    );
}