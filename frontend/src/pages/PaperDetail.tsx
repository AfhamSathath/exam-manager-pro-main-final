import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { Paper as PaperType, ModerationComment, PaperParticipant } from '@/types';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import StatusBadge from '@/components/StatusBadge';
import SignatureDisplay from '@/components/SignatureDisplay';
import { makePaperPdfUrl } from '@/lib/utils';
import { 
  FileText, 
  Send, 
  Save, 
  ArrowLeft, 
  MessageSquare,
  Download,
  ExternalLink
} from 'lucide-react';

const PaperDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, token } = useAuth();

  const [paper, setPaper] = useState<PaperType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [originalPdfFile, setOriginalPdfFile] = useState<File | null>(null);
  const [newPdfFile, setNewPdfFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resolvedPdfUrl, setResolvedPdfUrl] = useState<string | undefined>(undefined);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfOnline, setPdfOnline] = useState<boolean | null>(null);

  useEffect(() => {
    if (!id || !token) return;

    const fetchPaper = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/papers/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`API error: ${res.status}`);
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

  useEffect(() => {
    if (!paper) {
      setResolvedPdfUrl(undefined);
      setPdfError(null);
      return;
    }

    // Helpers to normalize participant IDs (string or populated object)
    const getParticipantId = (participant?: string | PaperParticipant): string | undefined => {
      if (!participant) return undefined;
      return typeof participant === 'string' ? participant : participant._id || participant.id;
    };

    // Check authorization: can only view if owner/involved or privileged role
    const canAccess =
      user?.currentRole === 'hod' ||
      (user?.currentRole === 'lecturer' && getParticipantId(paper.lecturerId) === user.id) ||
      (user?.currentRole === 'examiner' && getParticipantId(paper.examinerId) === user.id) ||
      (user?.currentRole === 'under_supervision' && getParticipantId(paper.supervisorId) === user.id);

    if (!canAccess) {
      setResolvedPdfUrl(undefined);
      setPdfError('Unauthorized: You do not have permission to access this paper');
      return;
    }

    const url = makePaperPdfUrl(paper.pdfUrl);
    setResolvedPdfUrl(url);

    if (!url) {
      setPdfError('Invalid PDF path (no pdfUrl recorded)');
      setPdfOnline(false);
    } else {
      setPdfError(null);
      setPdfOnline(null);
    }

    console.debug('PaperDetail PDF URL', paper.pdfUrl, url);
  }, [paper, user]);

  useEffect(() => {
    if (!resolvedPdfUrl) return;

    let cancelled = false;
    setPdfOnline(null);

    (async () => {
      try {
        const res = await fetch(resolvedPdfUrl, {
          method: 'HEAD',
          cache: 'no-store',
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('pdf')) {
          throw new Error(`Unexpected content-type: ${contentType}`);
        }

        if (!cancelled) {
          setPdfOnline(true);
          setPdfError(null);
        }
      } catch (err: any) {
        if (cancelled) return;
        console.error('PDF HEAD check failed', err);
        setPdfOnline(false);
        setPdfError(
          `Failed to load PDF document (fileserver may be unavailable, blocked by CORS, or the file is missing).
URL: ${resolvedPdfUrl}`
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resolvedPdfUrl]);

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

  const lecturerIdValue =
    typeof paper.lecturerId === 'string'
      ? paper.lecturerId
      : paper.lecturerId?._id || paper.lecturerId?.id;

  const canSubmitRevision =
    user?.currentRole === 'lecturer' &&
    paper.status === 'revision_required' &&
    lecturerIdValue &&
    String(lecturerIdValue) === String(user.id);

  const getRoleLabel = (comment: any) => {
    const role = comment.role;
    if (role === 'under_supervision' || role === 'examiner' || role === 'hod' || role === 'lecturer') {
      return role.replace(/_/g, ' ');
    }

    const text = ((comment.commentByName || comment.userName || comment.comment || '') as string).toLowerCase();
    if (text.includes('supervisor') || text.includes('under_supervision') || text.includes('revision_requested_by_supervisor')) {
      return 'under supervision';
    }
    if (text.includes('examiner')) return 'examiner';
    if (text.includes('hod')) return 'hod';
    if (text.includes('lecturer')) return 'lecturer';

    return 'unknown';
  };

  const isPdf = !!paper.pdfUrl;
  const pdfUrl = resolvedPdfUrl;

  const handleUploadRevision = async () => {
    if (!user || !token || !id) return;
    if (!newPdfFile) {
      toast.error('Please choose a PDF file to upload');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('pdf', newPdfFile);

      const updateRes = await fetch(`${import.meta.env.VITE_API_URL}/papers/${id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!updateRes.ok) {
        const errBody = await updateRes.json();
        throw new Error(errBody.message || 'Failed to upload revised paper');
      }

      const submitRes = await fetch(`${import.meta.env.VITE_API_URL}/papers/${id}/submit`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!submitRes.ok) {
        const errBody = await submitRes.json();
        throw new Error(errBody.message || 'Failed to submit revised paper');
      }

      toast.success('Revision uploaded and submitted to reviewer');
      navigate('/dashboard/papers');
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Unable to submit revision');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendToHOD = async () => {
    if (!user || !token || !id) return;
    if (paper.status !== 'pending_approval') return;

    // Check if examiner-approved PDF exists
    if (!paper.approvedPdfUrl) {
      toast.error('No examiner-approved PDF available. Cannot send to HOD.');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      if (originalPdfFile) {
        formData.append('originalPdf', originalPdfFile);
      }
      // Do not append finalPdf - use the examiner-approved version

      const res = await fetch(`${import.meta.env.VITE_API_URL}/papers/${id}/send-to-hod`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) {
        const errBody = await res.json();
        throw new Error(errBody.message || 'Failed to send to HOD');
      }
      toast.success('Paper sent to HOD for approval');
      navigate('/dashboard');
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Unable to send to HOD');
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold">{paper.courseCode}</h1>
              <StatusBadge status={paper.status} />
            </div>
            <p className="text-lg text-muted-foreground">{paper.courseName}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {paper.year} • {paper.semester} • {paper.paperType === 'exam' ? 'Examination' : 'Assessment'}
            </p>
          </div>
        </div>
        {/* Submit revision for under supervision */}
        {canSubmitRevision && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                Upload Revision (Under Supervision)
              </CardTitle>
              <CardDescription>
                Your paper was sent for under-supervision review and needs changes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Show latest supervisor revision request */}
              {(() => {
                const supervisorComments = paper.moderationComments?.filter(comment =>
                  comment.role === 'under_supervision' ||
                  comment.commentByName?.toLowerCase().includes('supervisor') ||
                  (comment.role === 'examiner' && comment.comment?.toLowerCase().includes('revision'))
                ).sort((a, b) => new Date(b.createdAt || b.timestamp || 0).getTime() - new Date(a.createdAt || a.timestamp || 0).getTime());

                const latestRevision = supervisorComments?.[0];

                if (latestRevision) {
                  return (
                    <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg mb-3">
                      <h4 className="font-medium text-orange-800 mb-1">Latest Revision Request from Supervisor:</h4>
                      <p className="text-sm text-orange-700">{latestRevision.comment}</p>
                      <p className="text-xs text-orange-600 mt-1">
                        By {latestRevision.commentByName || 'Supervisor'} on {new Date(latestRevision.createdAt || latestRevision.timestamp || Date.now()).toLocaleString()}
                      </p>
                    </div>
                  );
                }
                return null;
              })()}

              <Label htmlFor="revision-pdf-upload">Upload updated PDF</Label>
              <input
                id="revision-pdf-upload"
                name="revision-pdf"
                type="file"
                accept="application/pdf"
                onChange={(e) => e.target.files && setNewPdfFile(e.target.files[0])}
              />
              <Button
                disabled={!newPdfFile || isSubmitting}
                onClick={handleUploadRevision}
              >
                {isSubmitting ? 'Submitting...' : 'Upload & Resubmit to Reviewer'}
              </Button>
              <p className="text-xs text-muted-foreground">
                After upload, paper will be sent back to under-supervision again.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Send to HOD */}
        {paper.status === 'pending_approval' && user?.currentRole === 'lecturer' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                Send to HOD
              </CardTitle>
              <CardDescription>
                Upload the original PDF and use the examiner-approved version as the final PDF to send to HOD.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="font-medium text-green-800 mb-1">Final PDF (Examiner Approved):</h4>
                <p className="text-sm text-green-700">
                  {paper.approvedPdfUrl ? paper.approvedPdfUrl.split('/').pop() : 'No approved version available'}
                </p>
                <p className="text-xs text-green-600 mt-1">
                  This examiner-approved version will be used as the final PDF.
                </p>
              </div>
              <Label htmlFor="original-pdf-upload">Upload Original PDF</Label>
              <input
                id="original-pdf-upload"
                name="originalPdf"
                type="file"
                accept="application/pdf"
                onChange={(e) => e.target.files && setOriginalPdfFile(e.target.files[0])}
                required
              />
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-sm text-yellow-700">
                  ⚠️ Note: Only upload the original PDF. The examiner-approved version will automatically be used as the final PDF.
                </p>
              </div>
              <Button
                disabled={isSubmitting || !originalPdfFile || !paper.approvedPdfUrl}
                onClick={handleSendToHOD}
              >
                {isSubmitting ? 'Sending...' : 'Send to HOD'}
              </Button>
              <p className="text-xs text-muted-foreground">
                Original PDF is required. The examiner-approved version will be sent as the final PDF.
              </p>
            </CardContent>
          </Card>
        )}

        {/* PDF Content */}
        {isPdf && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                PDF Paper
              </CardTitle>
              <CardDescription>Version {paper.currentVersion}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2 mb-2">
                <Button variant="outline" asChild>
                  <a href={pdfUrl || '#'} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open PDF
                  </a>
                </Button>
                <Button asChild>
                  <a href={pdfUrl || '#'} download>
                    <Download className="w-4 h-4 mr-2" />
                    Download PDF
                  </a>
                </Button>
              </div>

              {pdfError ? (
                <div className="p-4 bg-red-50 border border-red-200 rounded">
                  <p className="font-medium text-red-700">PDF load error</p>
                  <p className="text-sm text-red-600">{pdfError}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Raw path: <code>{paper.pdfUrl}</code>
                  </p>
                </div>
              ) : (
                <div className="w-full h-[600px] rounded-md border overflow-hidden">
                  <embed
                    src={pdfUrl}
                    type="application/pdf"
                    width="100%"
                    height="100%"
                    onError={() => setPdfError('Failed to load PDF document. Please ensure the file exists, the server is accessible, and the URL is correctly encoded.')}
                  />
                  <div className="p-4 bg-muted/50 text-center">
                    <p className="text-sm text-muted-foreground">
                      If the PDF doesn't load above, <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">click here to open it in a new tab</a>
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Moderation Comments */}
        {paper.moderationComments?.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5" />
                Moderation Comments & Revisions
              </CardTitle>
              <CardDescription>
                Review feedback and revision requests from supervisors and examiners
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {paper.moderationComments
                .sort((a, b) => new Date(b.createdAt || b.timestamp || 0).getTime() - new Date(a.createdAt || a.timestamp || 0).getTime())
                .map((comment, index) => {
                  const isSupervisor = comment.role === 'under_supervision' || comment.commentByName?.toLowerCase().includes('supervisor');
                  const isRevisionRequest = comment.comment?.toLowerCase().includes('revision') || comment.comment?.toLowerCase().includes('changes');
                  const isFromSupervisor = isSupervisor || (comment.role === 'examiner' && paper.status === 'revision_required' && comment.comment?.includes('supervisor'));

                  return (
                    <div key={index} className={`p-4 rounded-lg border-l-4 ${
                      isRevisionRequest ? 'bg-orange-50 border-l-orange-500' :
                      isFromSupervisor ? 'bg-blue-50 border-l-blue-500' :
                      'bg-muted/50 border-l-gray-500'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-medium">{comment.commentByName || comment.userName || 'Reviewer'}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(comment.createdAt || comment.timestamp || Date.now()).toLocaleString()}
                        </span>
                        {isRevisionRequest && (
                          <span className="px-2 py-1 text-xs bg-orange-100 text-orange-800 rounded-full">
                            Revision Required
                          </span>
                        )}
                        {isFromSupervisor && (
                          <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full">
                            Supervisor
                          </span>
                        )}
                      </div>
                      <p className="text-sm">{comment.comment}</p>
                      <p className="text-xs text-muted-foreground mt-1">Role: {getRoleLabel(comment)}</p>
                    </div>
                  );
                })}
            </CardContent>
          </Card>
        )}

        {/* Under supervision / reviewer routing details */}
        {(paper.status === "under_supervision" || paper.status === "revision_required") && (
          <Card>
            <CardHeader>
              <CardTitle>Supervisor / Examiner Workflow</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm">
                This paper is currently <strong>{paper.status.replace('_', ' ')}</strong>.
              </p>
              <p className="text-sm mt-2">
                Lecturer: {String((paper.lecturerId as any)?.name || paper.lecturerName || 'Not assigned')} (lecturer)
              </p>
              <p className="text-sm mt-2">
                Supervisor: {String((paper.supervisorId as any)?.name || paper.supervisorName || 'Not assigned')} (under supervision)
              </p>
              <p className="text-sm">
                Examiner: {String((paper.examinerId as any)?.name || paper.examinerName || 'Not assigned')} (examiner)
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                In `under_supervision`, the supervisor may either approve the paper to go to examiner or request revision.
                In `revision_required`, the lecturer should upload an updated file and resubmit.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Signatures */}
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

export default PaperDetail;
