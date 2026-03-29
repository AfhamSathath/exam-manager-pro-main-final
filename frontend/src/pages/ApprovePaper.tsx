import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { makePaperPdfUrl } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, CheckCircle, Printer, ArrowLeft } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import StatusBadge from '@/components/StatusBadge';
import { toast } from 'sonner';

const ApprovePaper = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, token } = useAuth();

  const [paper, setPaper] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const API_URL = `${import.meta.env.VITE_API_URL}/papers`;

  useEffect(() => {
    if (!id || !token) return;

    const loadPaper = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_URL}/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Paper not found');
        const data = await res.json();
        setPaper(data);
      } catch (err: any) {
        setError(err.message || 'Failed to load paper');
      } finally {
        setLoading(false);
      }
    };

    loadPaper();
  }, [id, token]);

  const handleApprove = async () => {
    if (!paper || !token) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/${id}/approve`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to approve');
      }
      toast.success('Paper approved');
      navigate('/dashboard/approved');
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve paper');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = async () => {
    if (!paper || !token) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/${id}/print`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to mark as printed');
      }
      toast.success('Paper marked as printed');
      navigate('/dashboard/approved');
    } catch (err: any) {
      toast.error(err.message || 'Failed to mark paper as printed');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <DashboardLayout>Loading...</DashboardLayout>;

  if (!paper || error)
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold">{error || 'Paper not found'}</h2>
          <Button variant="link" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Go back
          </Button>
        </div>
      </DashboardLayout>
    );

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <Button variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>

        <Card>
          <CardHeader>
            <CardTitle>{paper.courseCode} - {paper.courseName}</CardTitle>
            <CardDescription>{paper.year} • {paper.semester}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm text-muted-foreground">Lecturer: {paper.lecturerName}</p>
                <p className="text-sm text-muted-foreground">Type: {paper.paperType}</p>
              </div>
              <StatusBadge status={paper.status} />
            </div>

            {paper.pdfUrl ? (
              <div>
                {paper.approvedPdfUrl ? (
                  <Tabs defaultValue="final" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="original">Original Version</TabsTrigger>
                      <TabsTrigger value="final">Final Version</TabsTrigger>
                    </TabsList>
                    <TabsContent value="original" className="mt-4">
                      <div className="w-full h-[600px] rounded-md border overflow-hidden bg-muted/30">
                        {makePaperPdfUrl(paper.pdfUrl) ? (
                          <>
                            <embed
                              src={makePaperPdfUrl(paper.pdfUrl)}
                              type="application/pdf"
                              width="100%"
                              height="100%"
                              onError={() => console.error('Original PDF failed to load')}
                            />
                            <div className="p-4 bg-muted/50 text-center">
                              <p className="text-sm text-muted-foreground">
                                If the PDF doesn't load above, <a href={makePaperPdfUrl(paper.pdfUrl)} target="_blank" rel="noopener noreferrer" className="text-primary underline">click here to open in new tab</a>
                              </p>
                            </div>
                          </>
                        ) : (
                          <div className="p-6 rounded-md text-center">
                            <p className="text-sm text-red-600">Failed to load PDF</p>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                    <TabsContent value="final" className="mt-4">
                      <div className="w-full h-[600px] rounded-md border overflow-hidden bg-muted/30">
                        {makePaperPdfUrl(paper.approvedPdfUrl) ? (
                          <>
                            <embed
                              src={makePaperPdfUrl(paper.approvedPdfUrl)}
                              type="application/pdf"
                              width="100%"
                              height="100%"
                              onError={() => console.error('Final PDF failed to load')}
                            />
                            <div className="p-4 bg-muted/50 text-center">
                              <p className="text-sm text-muted-foreground">
                                If the PDF doesn't load above, <a href={makePaperPdfUrl(paper.approvedPdfUrl)} target="_blank" rel="noopener noreferrer" className="text-primary underline">click here to open in new tab</a>
                              </p>
                            </div>
                          </>
                        ) : (
                          <div className="p-6 rounded-md text-center">
                            <p className="text-sm text-red-600">Failed to load final PDF</p>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>
                ) : (
                  <div className="w-full h-[600px] rounded-md border overflow-hidden bg-muted/30">
                    {makePaperPdfUrl(paper.pdfUrl) ? (
                      <>
                        <embed
                          src={makePaperPdfUrl(paper.pdfUrl)}
                          type="application/pdf"
                          width="100%"
                          height="100%"
                          onError={() => console.error('PDF failed to load')}
                        />
                        <div className="p-4 bg-muted/50 text-center">
                          <p className="text-sm text-muted-foreground">
                            If the PDF doesn't load above, <a href={makePaperPdfUrl(paper.pdfUrl)} target="_blank" rel="noopener noreferrer" className="text-primary underline">click here to open in new tab</a>
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="p-6 rounded-md text-center">
                        <p className="text-sm text-red-600">Failed to load PDF</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 bg-muted/50 rounded-md text-center">
                <p className="text-sm text-red-600">No paper file found</p>
              </div>
            )}

            <div className="flex gap-3">
              {paper.status === 'pending_approval' && (
                <>
                  <Button onClick={handleApprove} disabled={isSubmitting}>
                    <CheckCircle className="w-4 h-4 mr-2" /> Approve
                  </Button>
                  <Button variant="outline" onClick={handlePrint} disabled={isSubmitting}>
                    <Printer className="w-4 h-4 mr-2" /> Mark as Printed
                  </Button>
                </>
              )}
              {paper.status === 'approved' && <p className="text-success">Already approved.</p>}
              {paper.status === 'printed' && <p className="text-success">Already printed.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ApprovePaper;

