// frontend/src/components/dashboards/LecturerDashboard.tsx
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { makePaperPdfUrl } from "@/lib/utils";
import { useLocation, Link } from "react-router-dom";
import axios from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, CheckCircle, Clock, AlertCircle, Eye } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import { Year, Semester } from "@/types";

const API_URL = `${import.meta.env.VITE_API_URL}/papers`;

interface Paper {
  lecturerId: string;
  supervisorId?: { _id: string; name: string; email?: string };
  examinerId?: { _id: string; name: string; email?: string };
  _id: string;
  courseName: string;
  year: Year;
  semester: Semester;
  status: string;
  pdfUrl?: string;
  approvedPdfUrl?: string;
  createdAt: string;
  currentVersion?: number;
}

const LecturerDashboard = () => {
  const { user, token } = useAuth();
  const location = useLocation();

  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshFlag, setRefreshFlag] = useState(false);
  const [availableExaminers, setAvailableExaminers] = useState<{ _id: string; name: string; email: string }[]>([]);
  const [selectedExaminerByPaper, setSelectedExaminerByPaper] = useState<Record<string, string>>({});
  const [examinersByPaper, setExaminersByPaper] = useState<Record<string, { _id: string; name: string; email: string }[]>>({});

  // Refresh dashboard after navigation
  useEffect(() => {
    if (location.state?.refresh) {
      setRefreshFlag((prev) => !prev);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Fetch papers from API
  useEffect(() => {
    if (!user || !token) return;

    const fetchPapers = async () => {
      setLoading(true);
      try {
        const res = await axios.get(API_URL, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const userId = user?.id || (user as any)?._id;
        const lecturerPapers = res.data.filter(
          (p: any) => String(p.lecturerId?._id || p.lecturerId) === String(userId)
        );
        lecturerPapers.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setPapers(lecturerPapers);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchPapers();
  }, [user, token, refreshFlag]);

  // Fetch available examiners for lecturer for direct assignment when supervisor_approved
  useEffect(() => {
    if (!user || !token || user.currentRole !== 'lecturer') return;

    // Fetch examiners for papers that are supervisor_approved
    const supervisorApprovedPapers = papers.filter(paper => paper.status === 'supervisor_approved');
    
    supervisorApprovedPapers.forEach(async (paper) => {
      if (!examinersByPaper[paper._id]) {
        try {
          const res = await axios.get(`http://localhost:5001/api/papers/available-examiners?courseName=${encodeURIComponent(paper.courseName)}`, {
            headers: { Authorization: `Bearer ${token}` },
          });

          const available = res.data || [];

          setExaminersByPaper(prev => ({
            ...prev,
            [paper._id]: available,
          }));
        } catch (err) {
          console.error('Failed to fetch available examiners for paper', paper._id, err);
        }
      }
    });
  }, [papers, user, token, examinersByPaper]);

  // Define status categories
  const pendingStatuses = ["draft", "revision_required", "supervisor_approved"]; // waiting for lecturer action
  const inProgressStatuses = ["pending_moderation", "pending_approval", "under_supervision"]; // submitted, waiting for approval
  const approvedStatuses = ["approved", "printed"]; // fully approved

  // Stats
  const stats = {
    total: papers.length,
    pending: papers.filter((p) => pendingStatuses.includes(p.status)).length,
    inProgress: papers.filter((p) => inProgressStatuses.includes(p.status)).length,
    approved: papers.filter((p) => approvedStatuses.includes(p.status)).length,
  };

  const recentPapers = papers.slice(0, 5);

  // Submit paper: moves from draft/revision_required → pending_moderation
  const handleSubmit = async (paperId: string) => {
    try {
      await axios.patch(
        `${API_URL}/${paperId}/submit`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      // Optimistically update the paper status in UI
      setPapers((prev) =>
        prev.map((p) =>
          p._id === paperId ? { ...p, status: "pending_moderation" } : p
        )
      );
    } catch (err) {
      console.error("Failed to submit paper", err);
    }
  };

  const openPdf = (pdfUrl?: string) => {
    if (user?.currentRole !== 'lecturer' && user?.currentRole !== 'examiner' && user?.currentRole !== 'under_supervision' && user?.currentRole !== 'hod') {
      alert('Unauthorized: Cannot access papers');
      return;
    }
    const url = makePaperPdfUrl(pdfUrl);
    if (!url) return;
    window.open(url, '_blank');
  };

  const assignExaminer = async (paperId: string) => {
    const examinerId = selectedExaminerByPaper[paperId];
    if (!examinerId) {
      alert('Please select an examiner');
      return;
    }

    try {
      await axios.patch(
        `${API_URL}/${paperId}/moderate`,
        { action: 'send_to_examiner', examinerId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const assignedExaminer = (examinersByPaper[paperId] || []).find((e) => e._id === examinerId);
      setPapers((prev) =>
        prev.map((p) =>
          p._id === paperId
            ? {
                ...p,
                status: 'pending_moderation',
                examinerId: assignedExaminer
                  ? { _id: assignedExaminer._id, name: assignedExaminer.name, email: assignedExaminer.email }
                  : { _id: examinerId, name: availableExaminers.find((e) => e._id === examinerId)?.name || 'Assigned' },
              }
            : p
        )
      );
      alert('Examiner assigned successfully');
    } catch (err) {
      console.error('Failed to assign examiner', err);
      alert('Failed to assign examiner');
    }
  };

  if (loading)
    return (
      <div className="text-center py-10 text-muted-foreground">
        Loading dashboard...
      </div>
    );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Welcome back, {user?.name}</h1>
          <p className="text-muted-foreground mt-1">Manage your examination papers</p>
        </div>
        <Link to="/dashboard/create-paper">
          <Button>
            <FileText className="w-4 h-4 mr-2" /> Create Paper
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex justify-between items-center pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total Papers</CardTitle>
            <FileText className="w-5 h-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex justify-between items-center pb-2">
            <CardTitle className="text-sm text-muted-foreground">Pending</CardTitle>
            <Clock className="w-5 h-5 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.pending}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex justify-between items-center pb-2">
            <CardTitle className="text-sm text-muted-foreground">In Progress</CardTitle>
            <AlertCircle className="w-5 h-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.inProgress}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex justify-between items-center pb-2">
            <CardTitle className="text-sm text-muted-foreground">Approved</CardTitle>
            <CheckCircle className="w-5 h-5 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.approved}</div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Papers */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Papers</CardTitle>
        </CardHeader>
        <CardContent>
          {recentPapers.length === 0 ? (
            <p className="text-muted-foreground text-center py-6">
              No papers created yet
            </p>
          ) : (
            recentPapers.map((paper) => (
              <div
                key={paper._id}
                className="flex justify-between items-center p-4 border rounded-lg hover:bg-muted/40 transition"
              >
                <div>
                  <p className="font-medium">{paper.courseName}</p>
                  <p className="text-sm text-muted-foreground">
                    {paper.year} • {paper.semester}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Supervisor: {paper.supervisorId?.name || 'Not assigned'}
                    {paper.supervisorId?.email ? ` (${paper.supervisorId.email})` : ''}
                    {' '}| Examiner: {paper.examinerId?.name || 'N/A'}
                    {paper.examinerId?.email ? ` (${paper.examinerId.email})` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {paper.status === 'supervisor_approved' ? (
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedExaminerByPaper[paper._id] || ''}
                        onChange={(e) =>
                          setSelectedExaminerByPaper((prev) => ({
                            ...prev,
                            [paper._id]: e.target.value,
                          }))
                        }
                        className="rounded-md border p-1 text-sm"
                      >
                        <option value="">Select examiner</option>
                        {(examinersByPaper[paper._id] || []).length === 0 ? (
                          <option value="" disabled>
                            No examiners found for this course
                          </option>
                        ) : (
                          (examinersByPaper[paper._id] || []).map((examiner) => (
                            <option key={examiner._id} value={examiner._id}>
                              {examiner.name} ({examiner.email})
                            </option>
                          ))
                        )}
                      </select>
                      <Button size="sm" onClick={() => assignExaminer(paper._id)}>
                        Assign
                      </Button>
                    </div>
                  ) : pendingStatuses.includes(paper.status) ? (
                    <Button size="sm" onClick={() => handleSubmit(paper._id)}>
                      Submit
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" onClick={() => openPdf(paper.pdfUrl)}>
                    <Eye className="w-4 h-4 mr-2" /> View PDF
                  </Button>
                  {(paper.status === "approved" || paper.status === "printed") && paper.approvedPdfUrl && (
                    <Button size="sm" variant="outline" onClick={() => openPdf(paper.approvedPdfUrl)}>
                      <Eye className="w-4 h-4 mr-2" /> View Final PDF
                    </Button>
                  )}
                  <Link to={`/dashboard/papers/${paper._id}`}>
                    <Button size="sm">Details</Button>
                  </Link>
                  {(paper.currentVersion || 1) > 1 && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">
                      Revised
                    </span>
                  )}
                  <StatusBadge status={paper.status} />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default LecturerDashboard;
