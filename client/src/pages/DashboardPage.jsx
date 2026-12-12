import { Container, Spinner } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext.jsx';
import AuthScreen from '../components/AuthScreen.jsx';
import OfficerDashboard from './dashboards/OfficerDashboard.jsx';
import LabTechDashboard from './dashboards/LabTechDashboard.jsx';
import JudgeDashboard from './dashboards/JudgeDashboard.jsx';
import AdminDashboard from './dashboards/AdminDashboard.jsx';

export default function DashboardPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" variant="primary" />
      </Container>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <Container fluid="xl" className="py-4">
      {user.role === 'Officer' && <OfficerDashboard />}
      {user.role === 'LabTech' && <LabTechDashboard />}
      {user.role === 'Judge' && <JudgeDashboard />}
      {user.role === 'Admin' && <AdminDashboard />}
    </Container>
  );
}
