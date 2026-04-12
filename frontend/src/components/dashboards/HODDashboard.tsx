// frontend/src/pages/HODDashboard.tsx
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { makePaperPdfUrl } from "@/lib/utils";
import axios from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";

const API_URL = import.meta.env.VITE_API_URL + "/papers";

const HODDashboard = () => {
  const { user, token } = useAuth();
  const [papers, setPapers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !token) return;
    const fetchPapers = async () => {
      try {
        const res = await axios.get(API_URL, { headers: { Authorization: `Bearer ${token}` } });
        setPapers(res.data.filter((p: any) => (p.status === "pending_approval" || p.status === "approved") && p.lecturerId?.department === user.department));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPapers();
  }, [user, token]);

  const approvePaper = async (id: string) => {
    try {
      await axios.patch(`${API_URL}/${id}/approve/hod`, {}, { headers: { Authorization: `Bearer ${token}` } });
      setPapers(prev => prev.map(p => p._id === id ? { ...p, status: "approved" } : p));
    } catch (err) {
      console.error(err);
      alert("Failed to approve paper");
    }
  };

  const printPaper = async (id: string) => {
    try {
      await axios.patch(`${API_URL}/${id}/print`, {}, { headers: { Authorization: `Bearer ${token}` } });
      setPapers(prev => prev.filter(p => p._id !== id));
    } catch (err) {
      console.error(err);
      alert("Failed to send for printing");
    }
  };

  const openPdf = (pdfUrl?: string) => {
    if (user?.currentRole !== 'hod') {
      alert('Unauthorized: Only HOD can access papers');
      return;
    }
    const url = makePaperPdfUrl(pdfUrl);
    if (!url) return;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">HOD Dashboard</h1>
      {loading ? <p>Loading...</p> : papers.length === 0 ? <p>No papers to review</p> :
        <div className="grid gap-4">
          {papers.map(p => (
            <Card key={p._id}>
              <CardHeader>
                <CardTitle>{p.courseName}</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  {p.year} • {p.semester} • {p.paperType === 'exam' ? 'Exam' : 'Assessment'}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                  <p><strong>Lecturer:</strong> {p.lecturerId?.name || p.lecturerName || 'Unknown'}</p>
                  <p><strong>Supervisor:</strong> {p.supervisorId?.name || p.supervisorName || 'Unknown'}</p>
                  <p><strong>Examiner:</strong> {p.examinerId?.name || p.examinerName || 'Not assigned'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.status} />
                  {(p.currentVersion || 1) > 1 && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">
                      Revised
                    </span>
                  )}
                </div>

                {p.moderationComments?.length > 0 && (
                  <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs">
                    <p className="font-medium">Recent revision comments</p>
                    <ul className="list-disc list-inside mt-1 space-y-1">
                      {p.moderationComments.slice(-3).map((c: any, idx: number) => (
                        <li key={idx}>
                          <span className="font-semibold">{c.commentByName || 'Reviewer'}:</span> {c.comment}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 items-center">
                  <Button variant="outline" onClick={() => openPdf(p.pdfUrl)}>
                    <Eye className="w-4 h-4 mr-2" /> View PDF
                  </Button>
                  {(p.status === "pending_approval" || p.status === "approved") && p.approvedPdfUrl && (
                    <Button variant="outline" onClick={() => openPdf(p.approvedPdfUrl)}>
                      <Eye className="w-4 h-4 mr-2" /> View Final PDF
                    </Button>
                  )}
                  {p.status === "pending_approval" && (
                    <Button onClick={() => approvePaper(p._id)}>Approve</Button>
                  )}
                  {p.status === "approved" && (
                    <Button onClick={() => printPaper(p._id)}>Send Print</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      }
    </div>
  );
};

export default HODDashboard;
