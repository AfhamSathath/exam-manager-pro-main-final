import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/DashboardLayout';
import LecturerDashboard from '@/components/dashboards/LecturerDashboard';
import ExaminerDashboard from '@/components/dashboards/ExaminerDashboard';
import HODDashboard from '@/components/dashboards/HODDashboard';
// UnderSupervision is now routed via /dashboard/under-supervision directly


const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.currentRole === 'under_supervision') {
      navigate('/dashboard/under-supervision');
    }
  }, [user, navigate]);

  const renderDashboard = () => {
    switch (user?.currentRole) {
      case 'lecturer':
        return <LecturerDashboard />;
      case 'examiner':
        return <ExaminerDashboard />;
      case 'hod':
        return <HODDashboard />;
      default:
        return <div>Please select a role</div>;
    }
  };

  return (
    <DashboardLayout>
      {renderDashboard()}
    </DashboardLayout>
  );
};

export default Dashboard;
