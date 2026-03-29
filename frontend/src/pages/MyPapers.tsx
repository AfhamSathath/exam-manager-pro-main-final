// frontend/src/pages/MyPapers.tsx
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { makePaperPdfUrl } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

interface Paper {
  lecturerId: string;
  _id: string;
  year: string;
  semester: string;
  courseCode: string;
  courseName: string;
  paperType: "exam" | "assessment";
  status: string;
  pdfUrl?: string;
  currentVersion: number;
  signatures?: any[]; // optional now to avoid crash
}

const MyPapers = () => {
  const { user, token } = useAuth();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !token) return;

    const fetchPapers = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${import.meta.env.VITE_API_URL}/papers`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        // filter by lecturerId
        const userId = user?.id || (user as any)?._id;
        setPapers(data.filter((p: any) => String(p.lecturerId?._id || p.lecturerId) === String(userId)));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchPapers();
  }, [user, token]);

  const openPdf = (pdfUrl?: string) => {
    const url = makePaperPdfUrl(pdfUrl);
    if (!url) {
      alert('PDF URL is not available for this paper');
      return;
    }
    window.open(url, '_blank');
  };

  if (!user)
    return (
      <DashboardLayout>
        <p>Loading user...</p>
      </DashboardLayout>
    );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">My Papers</h1>

        {loading ? (
          <p className="text-center py-6">Loading papers...</p>
        ) : papers.length === 0 ? (
          <p className="text-center py-6 text-muted-foreground">No papers yet.</p>
        ) : (
          <div className="grid gap-4">
            {papers.map((paper) => (
              <Card key={paper._id} className="hover:shadow-md transition-shadow">
                <CardContent className="flex justify-between items-center">
                  <div>
                    <p className="font-semibold">
                      {paper.courseCode} - {paper.courseName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {paper.year} • {paper.semester} •{" "}
                      {paper.paperType === "exam" ? "Examination" : "Assessment"}
                    </p>
                    <div className="flex items-center gap-4 mt-1">
                      <StatusBadge status={paper.status} />
                      <span className="text-xs text-muted-foreground">
                        Version {paper.currentVersion}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {paper.signatures?.length ?? 0} signatures
                      </span>
                    </div>
                  </div>
                    <Button variant="outline" size="sm" onClick={() => openPdf(paper.pdfUrl)}>
                      <Eye className="w-4 h-4 mr-2" /> View PDF
                    </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default MyPapers;
