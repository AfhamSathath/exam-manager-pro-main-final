// frontend/src/pages/ExaminerDashboard.tsx
import { useEffect, useState } from "react";
// Remove DashboardLayout import if it's already wrapping the <Outlet /> in your router
import { useAuth } from "@/contexts/AuthContext";
import { makePaperPdfUrl } from "@/lib/utils";
import axios from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";

const API_URL = import.meta.env.VITE_API_URL + "/papers";

const ExaminerDashboard = () => {
  const { user, token } = useAuth();
  const [papers, setPapers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<{[key: string]: string}>({});

  useEffect(() => {
    if (!user || !token) return;
    const fetchPapers = async () => {
      try {
        const res = await axios.get(`${import.meta.env.VITE_API_URL}/papers/pending-review`, { headers: { Authorization: `Bearer ${token}` } });
        setPapers(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPapers();
  }, [user, token]);

  const requestRevision = async (id: string) => {
    try {
      await axios.patch(`${API_URL}/${id}/moderate`, { action: 'revision', comment: comments[id] }, { headers: { Authorization: `Bearer ${token}` } });
      setPapers(prev => prev.filter(p => p._id !== id));
    } catch (err) {
      console.error(err);
      alert('Failed to request revision');
    }
  };

  const approvePaper = async (id: string) => {
    try {
      await axios.patch(`${API_URL}/${id}/moderate`, { action: 'approve' }, { headers: { Authorization: `Bearer ${token}` } });
      setPapers(prev => prev.filter(p => p._id !== id));
    } catch (err) {
      console.error(err);
      alert('Failed to approve paper');
    }
  };

  const forwardToSupervision = async (id: string) => {
    try {
      await axios.patch(`${API_URL}/${id}/moderate`, { action: 'supervise' }, { headers: { Authorization: `Bearer ${token}` } });
      setPapers(prev => prev.filter(p => p._id !== id));
    } catch (err) {
      console.error(err);
      alert('Failed to forward paper to supervision');
    }
  };

  const openPdf = (pdfUrl?: string) => {
    if (user?.currentRole !== 'examiner') {
      alert('Unauthorized: Only examiners can access papers for moderation');
      return;
    }
    const url = makePaperPdfUrl(pdfUrl);
    if (!url) return;
    window.open(url, '_blank');
  };

  // REMOVE the <DashboardLayout> tags here to fix the double sidebar
  return (
    <div className="p-6 space-y-6"> 
      <h1 className="text-2xl font-bold text-slate-800">Examiner Dashboard</h1>
      {loading ? (
        <p>Loading...</p>
      ) : papers.length === 0 ? (
        <p className="text-muted-foreground">No papers pending moderation</p>
      ) : (
        <div className="grid gap-4">
          {papers.map(p => (
            <Card key={p._id} className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl">{p.courseName}</CardTitle>
                <div className="mt-1 text-xs text-muted-foreground">
                  Lecturer: {p.lecturerId?.name || 'Unknown'} | Supervisor: {p.supervisorId?.name || 'N/A'} | Examiner: {p.examinerId?.name || 'TBD'}
                </div>
                <div className="mt-1">
                  <StatusBadge status={p.status}/>
                  {(p.currentVersion || 1) > 1 && (
                    <span className="inline-flex items-center px-2 py-1 ml-2 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">
                      Revised
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input 
                  placeholder="Add suggestion/comment" 
                  value={comments[p._id] || ""} 
                  onChange={e => setComments({...comments, [p._id]: e.target.value})}
                />
                <div className="flex flex-wrap gap-3">
                  <Button variant="outline" onClick={() => openPdf(p.pdfUrl)}>
                    <Eye className="w-4 h-4 mr-2" /> View PDF
                  </Button>
                  <Button variant="secondary" onClick={() => forwardToSupervision(p._id)}>
                    Forward to Supervision
                  </Button>
                  <Button variant="outline" onClick={() => requestRevision(p._id)}>
                    Request Revision
                  </Button>
                  <Button className="bg-slate-900" onClick={() => approvePaper(p._id)}>
                    Approve
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExaminerDashboard;