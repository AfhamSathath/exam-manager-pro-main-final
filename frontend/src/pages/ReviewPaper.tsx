import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { makePaperPdfUrl } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import StatusBadge from '@/components/StatusBadge';
import SignatureDisplay from '@/components/SignatureDisplay';
import { toast } from 'sonner';
import {
  FileText,
  ArrowLeft,
  CheckCircle,
  XCircle,
  MessageSquare,
  Download,
  ExternalLink,
} from 'lucide-react';

const ReviewPaper = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, token } = useAuth();

  const [paper, setPaper] = useState<any | null>(null);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [availableExaminers, setAvailableExaminers] = useState<any[]>([]);
  const [selectedExaminerId, setSelectedExaminerId] = useState<string>('');
  const [approvedPdfFile, setApprovedPdfFile] = useState<File | null>(null);

  const API_URL = `${import.meta.env.VITE_API_URL}/papers`;

  useEffect(() => {
    if (!id || !token) return;

    const fetchPaper = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_URL}/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`API error ${res.status}`);
        const data = await res.json();
        setPaper(data);
      } catch (err: any) {
        setError(err.message || 'Failed to load paper');
      } finally {
        setLoading(false);
      }
    };

    fetchPaper();
  }, [id, token]);

  // Fetch available examiners for supervisors / lecturers based on paper course
  useEffect(() => {
    if (!token || !paper || (user?.currentRole !== 'under_supervision' && user?.currentRole !== 'lecturer')) return;

    const fetchExaminers = async () => {
      try {
        const courseName = paper.courseName ? encodeURIComponent(paper.courseName) : '';
        const courseQuery = courseName ? `?courseName=${courseName}` : '';
        const res = await fetch(`${API_URL}/available-examiners${courseQuery}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setAvailableExaminers(data);
        }
      } catch (err) {
        console.error('Failed to fetch examiners:', err);
      }
    };

    fetchExaminers();
  }, [token, user?.currentRole, paper]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">Loading paper...</div>
      </DashboardLayout>
    );
  }

  if (error || !paper) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold">{error || 'Paper not found'}</h2>
          <Button variant="link" onClick={() => navigate(-1)}>
            Go back
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const isUnderSupervisor = user?.currentRole === 'under_supervision';
  const isExaminer = user?.currentRole === 'examiner';
  const isLecturer = user?.currentRole === 'lecturer';

  const canReview =
    (isUnderSupervisor && paper.status === 'under_supervision') ||
    (isExaminer && paper.status === 'pending_moderation') ||
    (isLecturer && paper.status === 'revision_required') ||
    (isLecturer && paper.status === 'supervisor_approved');

  const pdfUrl = makePaperPdfUrl(paper?.pdfUrl);
  const isPdf = !!pdfUrl; // Only show PDF if URL is valid

  const handleModerate = async (action: string) => {
    if (!user || !token) return;
    if (action === 'revision' && !comment.trim()) {
      toast.error('Please provide comments when requesting revision');
      return;
    }
    if (action === 'send_to_examiner' && !selectedExaminerId) {
      toast.error('Please select an examiner');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('action', action);
      formData.append('comment', comment);
      if (action === 'send_to_examiner') {
        formData.append('examinerId', selectedExaminerId);
      }
      if ((action === 'approve' || action === 'send_to_examiner') && approvedPdfFile) {
        formData.append('approvedPdf', approvedPdfFile);
      }

      const res = await fetch(`${API_URL}/${id}/moderate`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to update status');
      }

      let successMsg = 'Action recorded';
      if (action === 'approve') successMsg = 'Approved and signed';
      if (action === 'revision') successMsg = 'Revision requested';
      if (action === 'reject') successMsg = 'Rejected';
      if (action === 'supervise') successMsg = 'Sent to under supervision';

      toast.success(successMsg);
      if (action === 'approve' && isUnderSupervisor) {
        navigate('/dashboard');
      } else if (action === 'send_to_examiner') {
        navigate('/dashboard');
      } else {
        navigate('/dashboard/review');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating status');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!user || !token) return;

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('action', 'approve');
      formData.append('comment', comment);
      if (approvedPdfFile) {
        formData.append('approvedPdf', approvedPdfFile);
      }

      const res = await fetch(`${API_URL}/${id}/moderate`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to moderate paper');
      }

      toast.success('Paper approved and sent to lecturer');
      navigate('/dashboard/review');
    } catch (err: any) {
      toast.error(err.message || 'Error moderating paper');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestRevision = async () => {
    if (!comment.trim()) {
      toast.error('Please provide feedback for the lecturer');
      return;
    }

    if (!user || !token) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/${id}/moderate`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'revision', comment }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to request revision');
      }

      toast.success('Revision requested');
      navigate('/dashboard/review');
    } catch (err: any) {
      toast.error(err.message || 'Error requesting revision');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
        <Button variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* Paper Header */}
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold">{paper.courseCode}</h1>
            <StatusBadge status={paper.status} />
          </div>
          <p className="text-muted-foreground">{paper.courseName}</p>
          <p className="text-sm text-muted-foreground">
            {paper.year} • {paper.semester} • Lecturer: {paper.lecturerId?.name || paper.lecturerName || 'Unknown'}
          </p>
          <p className="text-sm text-muted-foreground">
            Supervisor: {paper.supervisorId?.name || 'Not assigned'} | Examiner: {paper.examinerId?.name || 'N/A'}
          </p>
        </div>

        {/* PDF Viewer */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Paper Document
              </CardTitle>
              <CardDescription>Preview and download the paper</CardDescription>
            </div>
            {isPdf && pdfUrl && (
              <div className="flex gap-2">
                <Button variant="outline" asChild>
                  <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open
                  </a>
                </Button>
                <Button asChild>
                  <a href={pdfUrl} download>
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </a>
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {isPdf ? (
              <div className="w-full h-[600px] rounded-md border overflow-hidden">
                {pdfUrl ? (
                  <>
                    <embed
                      src={pdfUrl}
                      type="application/pdf"
                      width="100%"
                      height="100%"
                      onError={() => console.error('PDF failed to load:', pdfUrl)}
                    />
                    <div className="p-4 bg-muted/50 text-center">
                      <p className="text-sm text-muted-foreground">
                        If the PDF doesn't load above, <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">click here to open it in a new tab</a>
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="p-6 bg-muted/50 rounded-md text-center">
                    <p className="text-sm text-red-600">Invalid PDF path</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 bg-muted/50 rounded-md whitespace-pre-wrap">
                {paper.content || 'No content available'}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Examiner Review */}
        {canReview && (
          <Card className="border-examiner/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5" />
                Examiner Review
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Label htmlFor="comment">Comments / Suggestions</Label>
              <Textarea
                id="comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Enter feedback for lecturer..."
                className="min-h-[150px]"
              />

              {(isUnderSupervisor || isExaminer) && (
                <div className="space-y-2">
                  <Label htmlFor="approved-pdf-upload">Optional: Upload approved PDF version</Label>
                  <input
                    id="approved-pdf-upload"
                    name="approvedPdf"
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => e.target.files && setApprovedPdfFile(e.target.files[0])}
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  <p className="text-xs text-muted-foreground">
                    If you have made changes to the paper, upload the approved version here.
                  </p>
                </div>
              )}

              {isLecturer && paper.status === 'supervisor_approved' && (
                <div className="space-y-2">
                  <Label htmlFor="examiner-select">Select 2nd Examiner</Label>
                  <Select value={selectedExaminerId} onValueChange={setSelectedExaminerId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose an examiner..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableExaminers.map((examiner) => (
                        <SelectItem key={examiner._id} value={examiner._id}>
                          {examiner.name} ({examiner.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex flex-wrap gap-4">
                {isLecturer && paper.status === 'revision_required' && (
                  <Button
                    className="flex-1 bg-primary hover:bg-primary/90"
                    onClick={async () => {
                      setIsSubmitting(true);
                      try {
                        const res = await fetch(`${API_URL}/${id}/submit`, {
                          method: 'PATCH',
                          headers: { Authorization: `Bearer ${token}` },
                        });
                        if (!res.ok) {
                          const errorData = await res.json();
                          throw new Error(errorData.message || 'Failed to resubmit');
                        }
                        toast.success('Resubmitted successfully');
                        navigate('/dashboard/papers');
                      } catch (err: any) {
                        toast.error(err.message || 'Resubmit failed');
                      } finally {
                        setIsSubmitting(false);
                      }
                    }}
                    disabled={isSubmitting}
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Resubmit for Review
                  </Button>
                )}

                {isLecturer && paper.status === 'supervisor_approved' && (
                  <Button
                    className="flex-1 bg-success hover:bg-success/90"
                    onClick={() => handleModerate('send_to_examiner')}
                    disabled={isSubmitting}
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Send to Examiner
                  </Button>
                )}

                {(isUnderSupervisor || isExaminer) && (
                  <>
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() => handleModerate('revision')}
                      disabled={isSubmitting}
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      Request Revision
                    </Button>
                    <Button
                      className="flex-1 bg-success hover:bg-success/90"
                      onClick={() => handleModerate('approve')}
                      disabled={isSubmitting}
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Approve & Sign
                    </Button>
                  </>
                )}

                {isExaminer && paper.status === 'pending_moderation' && (
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleModerate('supervise')}
                    disabled={isSubmitting}
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Forward to Supervision
                  </Button>
                )}

                {(isUnderSupervisor || isExaminer) && (
                  <Button
                    variant="ghost"
                    className="flex-1"
                    onClick={() => handleModerate('reject')}
                    disabled={isSubmitting}
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Reject
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Previous Comments */}
        {paper.moderationComments?.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Previous Comments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {paper.moderationComments.map((c, index) => (
                <div key={index} className="p-4 bg-muted/50 rounded-md">
                  <div className="flex justify-between text-sm mb-1">
                    <strong>{c.commentByName || c.username || 'Reviewer'}</strong>
                    <span className="text-muted-foreground">
                      {new Date(c.createdAt || c.timestamp || Date.now()).toLocaleString()}
                    </span>
                  </div>
                  <p>{c.comment}</p>
                  <p className="text-xs text-muted-foreground mt-1">Role: {c.role || 'N/A'}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Signature Trail */}
        <Card>
          <CardHeader>
            <CardTitle>Signature Trail</CardTitle>
          </CardHeader>
          <CardContent>
            <SignatureDisplay signatures={paper.signatures} />
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ReviewPaper;
