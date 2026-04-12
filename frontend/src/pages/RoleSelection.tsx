import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserRole } from "@/types";
import { 
  BookOpen, 
  FileCheck, 
  Users, 
  ShieldCheck, 
  GraduationCap,
  ArrowRight
} from "lucide-react";
import { useEffect } from "react";

const ROLE_DETAILS: Record<string, { label: string; description: string; icon: any; color: string }> = {
  lecturer: {
    label: "Lecturer",
    description: "Create and manage your exam papers",
    icon: BookOpen,
    color: "bg-blue-500",
  },
  examiner: {
    label: "2nd Examiner",
    description: "Review and moderate assigned papers",
    icon: FileCheck,
    color: "bg-purple-500",
  },
  hod: {
    label: "HOD",
    description: "Approve papers and manage department",
    icon: ShieldCheck,
    color: "bg-emerald-500",
  },
  under_supervision: {
    label: "Under Supervision",
    description: "Manage papers under senior guidance",
    icon: Users,
    color: "bg-amber-500",
  },
  admin: {
    label: "Administrator",
    description: "System management and user control",
    icon: ShieldCheck,
    color: "bg-rose-500",
  }
};

const RoleSelection = () => {
  const { user, setSelectedRole } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // If user has no roles or only one, redirect appropriately
    if (!user) {
      navigate("/login");
      return;
    }

    if (user.roles.length === 1) {
      handleRoleSelect(user.roles[0]);
    }
  }, [user, navigate]);

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    navigate("/dashboard");
  };

  if (!user || user.roles.length <= 1) return null;

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <div className="w-full max-w-2xl animate-slide-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-secondary mb-4 shadow-glow">
            <GraduationCap className="w-8 h-8 text-secondary-foreground" />
          </div>
          <h1 className="text-3xl font-bold text-primary-foreground mb-2">
            Welcome back, {user.name}
          </h1>
          <p className="text-primary-foreground/80">
            Select a role to continue to your dashboard
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {user.roles.map((role) => {
            const details = ROLE_DETAILS[role] || {
              label: role,
              description: "Access your dashboard",
              icon: BookOpen,
              color: "bg-slate-500",
            };
            const Icon = details.icon;

            return (
              <Card 
                key={role}
                className="group cursor-pointer hover:shadow-xl transition-all duration-300 border-0 overflow-hidden transform hover:-translate-y-1"
                onClick={() => handleRoleSelect(role as UserRole)}
              >
                <CardHeader className="pb-2">
                  <div className={`w-12 h-12 rounded-xl ${details.color} flex items-center justify-center mb-2 text-white shadow-lg group-hover:scale-110 transition-transform`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-xl group-hover:text-primary transition-colors">
                    {details.label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm mb-4">
                    {details.description}
                  </CardDescription>
                  <div className="flex items-center text-primary font-semibold text-sm">
                    Enter Dashboard
                    <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <p className="text-center text-primary-foreground/60 mt-8 text-sm">
          You can switch between roles anytime from your profile settings.
        </p>
      </div>
    </div>
  );
};

export default RoleSelection;
