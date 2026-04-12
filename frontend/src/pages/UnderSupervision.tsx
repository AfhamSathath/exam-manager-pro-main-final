import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { useEffect, useState } from "react";
import { makePaperPdfUrl } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import StatusBadge from "@/components/StatusBadge";

interface Paper {
  _id: string;
  courseCode: string;
  courseName: string;
  year: string;
  semester: string;
  paperType: "exam" | "assessment";
  status: string;
  pdfUrl?: string;
  lecturerId?: { _id: string; name: string };
  supervisorId?: { _id: string; name: string };
  examinerId?: { _id: string; name: string };
  createdAt: string;
}

const UnderSupervision = () => {
  const { user, token } = useAuth();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const userId = user?.id || (user as any)?._id;
    if (!userId || !token) return;

    // Check if user has appropriate role
    if (user.currentRole !== 'examiner' && user.currentRole !== 'under_supervision') {
      setError('Access denied: Only examiners and under supervision users can view this page');
      setLoading(false);
      return;
    }

    const fetchPapers = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/papers/under-supervision/${userId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`API error: ${res.status}`);
        const data = await res.json();
        setPapers(Array.isArray(data) ? data : Array.isArray(data?.papers) ? data.papers : []);
      } catch (err: any) {
        setError(err.message || "Failed to fetch papers");
      } finally {
        setLoading(false);
      }
    };

    fetchPapers();
  }, [user, token]);

  const openPdf = (e: React.MouseEvent, pdfUrl?: string) => {
    e.preventDefault();
    const url = makePaperPdfUrl(pdfUrl);
    if (!url) return;
    window.open(url, '_blank');
  };

  if (!user) return <DashboardLayout><div className="text-center py-12">Loading user info...</div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-3xl font-bold text-foreground">Under Supervision</h1>
        {loading && <p className="text-muted-foreground py-6">Loading papers under supervision...</p>}
        {error && <p className="text-red-500">{error}</p>}
        {!loading && papers.length === 0 && <p className="text-muted-foreground py-6">No papers under supervision.</p>}

        <div className="grid gap-4">
          {papers.map((p) => (
            <Link key={p._id} to={`/dashboard/review/${p._id}`}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-6 flex justify-between items-start">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <FileText className="w-6 h-6 text-primary" />
                    </div>
                      <div>
                        <h3 className="font-semibold text-lg">{p.courseCode} - {p.courseName}</h3>
                        <p className="text-sm text-muted-foreground mt-1">{p.year} • {p.semester} • {p.paperType === "exam" ? "Examination" : "Assessment"}</p>
                        <p className="text-sm text-muted-foreground">Lecturer: {p.lecturerId?.name || "Unknown"}</p>
                        <p className="text-sm text-muted-foreground">Supervisor: {p.supervisorId?.name || "NA"}</p>
                        {p.examinerId && <p className="text-sm text-muted-foreground">2nd Examiner: {p.examinerId.name}</p>}
                        <div className="mt-3 flex gap-3 items-center">
                          <StatusBadge status={p.status} />
                          <button 
                            className="inline-flex items-center text-sm bg-secondary text-secondary-foreground hover:bg-secondary/80 h-8 px-3 rounded-md"
                            onClick={(e) => openPdf(e, p.pdfUrl)}
                          >
                            <Eye className="w-4 h-4 mr-2" /> View PDF
                          </button>
                        </div>
                      </div>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleDateString()}</span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default UnderSupervision;
