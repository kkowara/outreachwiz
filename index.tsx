
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { jsPDF } from "jspdf";

// --- Types ---
type CustomVariable = {
  id: string;
  key: string;
  value: string;
};

type AppState = {
  // Persona
  role: string;
  services: string;
  senderLinkedIn: string;
  
  // Target
  leadName: string;
  leadCompany: string;
  leadLinkedIn: string;
  
  // Logic
  methodology: string;
  additionalContext: string;
  
  // Dynamic
  customVariables: CustomVariable[];
};

// --- Default Constants from PDF ---
const DEFAULT_ROLE = "Outreach Specialist for Supply Chain & Logistics Leader";
const DEFAULT_SERVICES = "Supply Chain & Logistics services, Outdoor & Nutrition Industry Enthusiast";

const DEFAULT_METHODOLOGY = `
OBJECTIVE:
Analyze the lead's online presence and generate a personalized outreach strategy.

PART 1: SOCIAL PROFILES
Present a bulleted list of the lead's prominent social profiles with links.
Format:
- LinkedIn: [Link]
- Twitter/X: [Link]
- ... [Include Personal Website, Newsletter, Company Website if found]

PART 2: LEAD SUMMARY BIO
Write a detailed summary bio. Inform me at a high-level about who they are, what they do, past businesses, awards, or news appearances.

PART 3: AUDIT & SCORING
Audit their social profiles and give a score (0-3) for each category with a short explanation.

Criteria 1: Posting Frequency (Score 0-3)
- 0: No posts in 30 days.
- 1: 1 post in last 15 days.
- 2: 7 posts in last 14 days.
- 3: Daily posts in last 14 days.

Criteria 2: Funnel Strategy (Score 0-3)
- 0: No link in bio.
- 1: Link to generic website.
- 2: Link to newsletter landing page, linked 5+ times in posts.
- 3: dedicated landing page, linked 15+ times, clear funnel.

Criteria 3: Newsletter Quality (Score 0-3)
- 0: No newsletter.
- 1: Weak offer ("Subscribe for updates").
- 2: Clear offer/tangible value.
- 3: Dedicated page, testimonials, very clear value proposition.

PART 4: BIGGEST PROBLEMS
Identify specific missed opportunities (e.g., repeating ideas, overly technical, no CTA).
Connect these problems to my services defined in the prompt.

PART 5: OUTREACH SCRIPTS
Generate 2 scripts based on the problems identified.

Script A: DM Script (Rules)
1. Broken into 3 distinct short messages (simulating a casual chat).
2. Message 1: A "hook" question about their biggest problem (e.g., "Is your newsletter broken?").
3. Message 2: Casual explanation of who I am and my service (tie to the problem).
4. Message 3: CTA (e.g., "Happy to show you how to fix this?").
5. Tone: Very casual, lowercase optional, "friend texting a friend".

Script B: Email Script (Rules)
1. Subject line: Casual, lower case (e.g. "tried subscribing but it's broken").
2. Body: 5 sentences or less.
3. Casual tone.
4. Expand slightly on the solution in the second sentence.
`;

const INITIAL_STATE: AppState = {
  role: DEFAULT_ROLE,
  services: DEFAULT_SERVICES,
  senderLinkedIn: "",
  leadName: "",
  leadCompany: "",
  leadLinkedIn: "",
  methodology: DEFAULT_METHODOLOGY,
  additionalContext: "",
  customVariables: [
    { id: '1', key: 'Mutual Connection', value: '' },
    { id: '2', key: 'Event Met At', value: '' }
  ]
};

// --- Components ---

const VariableInput: React.FC<{ 
  variable: CustomVariable; 
  onChange: (id: string, field: 'key' | 'value', val: string) => void;
  onRemove: (id: string) => void;
}> = ({ 
  variable, 
  onChange, 
  onRemove 
}) => (
  <div className="flex gap-2 mb-2 items-start group">
    <div className="flex-1 space-y-1">
      <input
        type="text"
        placeholder="Variable Name (e.g. Event)"
        className="w-full text-xs font-bold text-slate-300 bg-slate-800 border border-slate-700 rounded px-2 py-1 focus:border-purple-500 outline-none placeholder-slate-600"
        value={variable.key}
        onChange={(e) => onChange(variable.id, 'key', e.target.value)}
      />
      <input
        type="text"
        placeholder="Value (e.g. CES 2024)"
        className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-200 focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none placeholder-slate-600"
        value={variable.value}
        onChange={(e) => onChange(variable.id, 'value', e.target.value)}
      />
    </div>
    <button 
      onClick={() => onRemove(variable.id)}
      className="text-slate-600 hover:text-red-400 p-2 mt-4 transition-colors opacity-0 group-hover:opacity-100"
      title="Remove Variable"
    >
      &times;
    </button>
  </div>
);

const App = () => {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<string>("");
  const [showMethodology, setShowMethodology] = useState(false);

  // --- Actions ---

  const handleAddVariable = () => {
    setState(prev => ({
      ...prev,
      customVariables: [
        ...prev.customVariables,
        { id: Date.now().toString(), key: '', value: '' }
      ]
    }));
  };

  const handleVariableChange = (id: string, field: 'key' | 'value', val: string) => {
    setState(prev => ({
      ...prev,
      customVariables: prev.customVariables.map(v => 
        v.id === id ? { ...v, [field]: val } : v
      )
    }));
  };

  const handleRemoveVariable = (id: string) => {
    setState(prev => ({
      ...prev,
      customVariables: prev.customVariables.filter(v => v.id !== id)
    }));
  };

  const handleGenerate = async () => {
    if (!state.leadName || !state.leadCompany) {
      alert("Please provide at least a Lead Name and Company.");
      return;
    }

    setIsGenerating(true);
    setResult("");

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const variablesText = state.customVariables
        .filter(v => v.key.trim() !== '')
        .map(v => `${v.key}: ${v.value || '(Not provided)'}`)
        .join('\n');

      const prompt = `
        You are an intelligent outreach assistant named "Outreach Wizard".
        
        === MY PROFILE ===
        Role: ${state.role}
        Services Offered: ${state.services}
        My LinkedIn: ${state.senderLinkedIn || "Not provided"}

        === TARGET LEAD ===
        Name: ${state.leadName}
        Company: ${state.leadCompany}
        Lead LinkedIn: ${state.leadLinkedIn || "Search for it"}

        === CUSTOM CONTEXT ===
        ${variablesText}

        === ADDITIONAL INSTRUCTIONS ===
        ${state.additionalContext}

        === METHODOLOGY & RULES ===
        ${state.methodology}

        === TASK ===
        Using the provided information and by searching for the lead online (LinkedIn, X, etc), 
        generate the full report following the sections in the Methodology exactly.
        If you cannot find specific real-time data, make reasonable inferences based on their likely profile as a ${state.leadCompany} employee, but explicitly state if you are inferring.
        Important: Use the Custom Context variables in the outreach scripts if they are provided and relevant.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }] 
        }
      });

      let text = response.text || "No output generated.";

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks) {
        const sources = chunks
          .map(chunk => chunk.web?.uri)
          .filter((uri): uri is string => !!uri);
          
        if (sources.length > 0) {
          const uniqueSources = Array.from(new Set(sources));
          text += "\n\n### Sources\n" + uniqueSources.map(s => `- ${s}`).join("\n");
        }
      }

      setResult(text);

    } catch (error) {
      console.error(error);
      setResult(`Error generating script: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportPDF = () => {
    if (!result) return;
    const doc = new jsPDF();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    
    // Add title
    doc.setFontSize(16);
    doc.text(`Outreach Report: ${state.leadName}`, 10, 15);
    
    // Add content
    doc.setFontSize(10);
    const splitText = doc.splitTextToSize(result, 180); // Wrap to 180 units width
    
    let y = 25;
    const lineHeight = 5;
    const pageHeight = doc.internal.pageSize.height;
    
    splitText.forEach((line: string) => {
      if (y > pageHeight - 10) {
        doc.addPage();
        y = 10;
      }
      doc.text(line, 10, y);
      y += lineHeight;
    });

    doc.save(`Outreach_Report_${state.leadName.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col md:flex-row">
      
      {/* --- Left Panel: Configuration --- */}
      <div className="w-full md:w-[450px] bg-slate-900 border-r border-slate-800 flex flex-col h-screen overflow-y-auto shrink-0 shadow-2xl z-10 custom-scrollbar">
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-900/50">
               <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
            </div>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">
                Outreach Wizard
              </h1>
              <p className="text-xs text-slate-500">AI-Powered Strategy Engine</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-8 flex-1">
          
          {/* Section: Sender Persona */}
          <section className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider font-bold text-slate-500 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
              Sender Persona
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">My Role</label>
                <input 
                  type="text" 
                  className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-100 focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all placeholder-slate-600"
                  value={state.role}
                  onChange={(e) => setState({...state, role: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">My LinkedIn Profile URL</label>
                <input 
                  type="text" 
                  placeholder="https://linkedin.com/in/me"
                  className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-100 focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all placeholder-slate-600"
                  value={state.senderLinkedIn}
                  onChange={(e) => setState({...state, senderLinkedIn: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">My Services</label>
                <textarea 
                  className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-100 focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all h-20 resize-none placeholder-slate-600 custom-scrollbar"
                  value={state.services}
                  onChange={(e) => setState({...state, services: e.target.value})}
                />
              </div>
            </div>
          </section>

          {/* Section: Target Info */}
          <section className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider font-bold text-slate-500 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              Target Lead
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-1">
                <label className="block text-xs font-medium text-slate-400 mb-1">Lead Name</label>
                <input 
                  type="text" 
                  placeholder="e.g. John Doe"
                  className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-100 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-slate-600"
                  value={state.leadName}
                  onChange={(e) => setState({...state, leadName: e.target.value})}
                />
              </div>
              <div className="col-span-1">
                <label className="block text-xs font-medium text-slate-400 mb-1">Company</label>
                <input 
                  type="text" 
                  placeholder="e.g. Acme Corp"
                  className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-100 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-slate-600"
                  value={state.leadCompany}
                  onChange={(e) => setState({...state, leadCompany: e.target.value})}
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">Lead LinkedIn Profile URL (Optional)</label>
                <input 
                  type="text" 
                  placeholder="https://linkedin.com/in/lead (Helps accuracy)"
                  className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-100 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-slate-600"
                  value={state.leadLinkedIn}
                  onChange={(e) => setState({...state, leadLinkedIn: e.target.value})}
                />
              </div>
            </div>
          </section>

          {/* Section: Custom Variables */}
          <section className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xs uppercase tracking-wider font-bold text-slate-500 flex items-center gap-2">
                 <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                 Custom Context
              </h2>
              <button 
                onClick={handleAddVariable}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
              >
                + Add Variable
              </button>
            </div>
            <div className="bg-slate-800/50 p-3 rounded-lg border border-slate-800">
              {state.customVariables.length === 0 && (
                <p className="text-xs text-slate-500 italic text-center py-2">No variables added.</p>
              )}
              {state.customVariables.map(v => (
                <VariableInput 
                  key={v.id} 
                  variable={v} 
                  onChange={handleVariableChange} 
                  onRemove={handleRemoveVariable}
                />
              ))}
            </div>
          </section>

          {/* Section: Additional Context */}
          <section className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider font-bold text-slate-500 flex items-center gap-2">
               <span className="w-1.5 h-1.5 rounded-full bg-pink-500"></span>
               Run Specifics
            </h2>
            <div>
              <textarea 
                placeholder="Specific instructions for this run (e.g. 'Focus on their recent Series B funding')..."
                className="w-full text-sm bg-slate-800 border border-slate-700 rounded px-3 py-2 text-slate-100 focus:ring-1 focus:ring-pink-500 focus:border-pink-500 outline-none transition-all h-20 placeholder-slate-600 custom-scrollbar"
                value={state.additionalContext}
                onChange={(e) => setState({...state, additionalContext: e.target.value})}
              />
            </div>
          </section>

           {/* Section: Methodology Toggle */}
           <section className="pt-4 border-t border-slate-800">
            <button 
              onClick={() => setShowMethodology(!showMethodology)}
              className="flex items-center text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors w-full group"
            >
              <span className={`mr-2 transform transition-transform ${showMethodology ? 'rotate-90 text-purple-400' : 'text-slate-600'}`}>▶</span>
              <span className="group-hover:underline">Edit Prompt Methodology</span>
            </button>
            {showMethodology && (
              <div className="mt-3 animate-in fade-in slide-in-from-top-2">
                <textarea 
                  className="w-full text-xs font-mono bg-slate-950 border border-slate-800 text-slate-400 rounded px-3 py-2 focus:ring-1 focus:ring-purple-500 outline-none h-64 custom-scrollbar"
                  value={state.methodology}
                  onChange={(e) => setState({...state, methodology: e.target.value})}
                />
              </div>
            )}
           </section>

        </div>

        <div className="p-6 border-t border-slate-800 bg-slate-900 z-20">
          <button 
            onClick={handleGenerate}
            disabled={isGenerating}
            className={`w-full py-3 px-4 rounded-lg font-bold shadow-lg transition-all 
              ${isGenerating 
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
                : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:shadow-purple-900/30 hover:scale-[1.02] active:scale-[0.98]'
              }`}
          >
            {isGenerating ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white/50" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Conjuring Strategy...
              </span>
            ) : "Generate Outreach Strategy"}
          </button>
        </div>
      </div>

      {/* --- Right Panel: Result --- */}
      <div className="flex-1 h-screen overflow-y-auto bg-slate-950 p-4 md:p-8 custom-scrollbar">
        <div className="max-w-4xl mx-auto pb-20">
          {!result && !isGenerating && (
            <div className="h-[600px] flex flex-col items-center justify-center text-slate-700 border-2 border-dashed border-slate-800 rounded-xl bg-slate-900/50">
              <div className="w-20 h-20 rounded-full bg-slate-900 flex items-center justify-center mb-6">
                <svg className="w-10 h-10 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                </svg>
              </div>
              <p className="text-xl font-medium text-slate-500">Ready to cast spell</p>
              <p className="text-sm mt-2 text-slate-600">Configure your wizard parameters on the left.</p>
            </div>
          )}

          {isGenerating && (
             <div className="bg-slate-900 rounded-xl shadow-lg border border-slate-800 p-8 space-y-6 animate-pulse">
                <div className="h-5 bg-slate-800 rounded w-1/3 mb-8"></div>
                <div className="space-y-4">
                  <div className="h-3 bg-slate-800 rounded w-full"></div>
                  <div className="h-3 bg-slate-800 rounded w-5/6"></div>
                  <div className="h-3 bg-slate-800 rounded w-4/5"></div>
                </div>
                <div className="h-40 bg-slate-800/50 rounded border border-slate-800 my-8"></div>
                <div className="space-y-4">
                  <div className="h-3 bg-slate-800 rounded w-full"></div>
                  <div className="h-3 bg-slate-800 rounded w-3/4"></div>
                </div>
             </div>
          )}

          {result && (
            <div className="bg-slate-900 rounded-xl shadow-2xl border border-slate-800 overflow-hidden ring-1 ring-white/5">
               <div className="bg-slate-900/50 border-b border-slate-800 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4 backdrop-blur-sm sticky top-0 z-10">
                 <div className="flex items-center gap-2">
                    <span className="text-green-400 text-lg">✨</span>
                    <h2 className="font-semibold text-slate-200">Generated Strategy Report</h2>
                 </div>
                 <div className="flex gap-2">
                   <button 
                    onClick={handleExportPDF}
                    className="flex items-center gap-2 text-xs font-medium bg-slate-800 border border-slate-700 hover:bg-slate-700 hover:text-white px-3 py-2 rounded transition-all text-slate-400"
                   >
                     <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                     Export PDF
                   </button>
                   <button 
                    onClick={() => {navigator.clipboard.writeText(result)}}
                    className="flex items-center gap-2 text-xs font-medium bg-purple-900/30 border border-purple-500/30 hover:bg-purple-900/50 hover:border-purple-500/50 px-3 py-2 rounded text-purple-300 transition-all"
                   >
                     <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"></path></svg>
                     Copy Text
                   </button>
                 </div>
               </div>
               <div className="p-8 prose prose-invert prose-slate max-w-none">
                  {/* Markdown Rendering */}
                  {result.split('\n').map((line, i) => {
                    if (line.startsWith('### ')) return <h3 key={i} className="text-lg font-bold mt-6 mb-3 text-purple-300">{line.replace('### ', '')}</h3>;
                    if (line.startsWith('## ')) return <h2 key={i} className="text-xl font-bold mt-8 mb-4 pb-2 border-b border-slate-700 text-slate-100">{line.replace('## ', '')}</h2>;
                    if (line.startsWith('# ')) return <h1 key={i} className="text-2xl font-black mt-4 mb-6 text-white">{line.replace('# ', '')}</h1>;
                    if (line.startsWith('- ')) return <li key={i} className="ml-4 list-disc text-slate-300 mb-1 pl-1 marker:text-purple-500">{line.replace('- ', '')}</li>;
                    if (line.match(/^\d+\. /)) return <div key={i} className="ml-4 mb-2 text-slate-300 font-medium">{line}</div>;
                    if (line.trim() === '') return <br key={i} />;
                    return <p key={i} className="mb-2 text-slate-400 leading-relaxed">{line}</p>;
                  })}
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
