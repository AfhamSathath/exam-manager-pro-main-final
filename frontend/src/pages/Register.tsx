import { useState, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GraduationCap,
  User,
  Mail,
  Lock,
  Building,
  UserCog,
  ArrowRight,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { UserRole, Department, DEPARTMENTS } from "@/types";

const API_URL = `${import.meta.env.VITE_API_URL}/auth`;

const ROLES: { value: UserRole; label: string }[] = [
  { value: "lecturer", label: "Lecturer" },
  { value: "examiner", label: "2nd Examiner" },
  { value: "under_supervision", label: "Under Supervision" },
  { value: "hod", label: "Head of Department (HOD)" },
];

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {  } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [years, setYears] = useState<string[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [courses, setCourses] = useState<string[]>([]);
  const [courseLoading, setCourseLoading] = useState(false);

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    roles: [] as UserRole[],
    department: "" as Department,
    year: "",
    semester: "",
    courses: [] as string[],
  });

  // Fetch courses when department changes (for examiner roles)
  useEffect(() => {
    if (formData.roles.includes("examiner") && formData.department) {
      const fetchCourses = async () => {
        setCourseLoading(true);
        try {
          const params = new URLSearchParams({
            department: formData.department,
          });
          if (formData.year) params.append("year", formData.year);
          if (formData.semester) params.append("semester", formData.semester);

          const res = await axios.get(
            `${import.meta.env.VITE_API_URL}/papers/courses/by-department?${params.toString()}`
          );
          setYears(res.data.years || []);
          setSemesters(res.data.semesters || []);
          setCourses(res.data.courses || []);
        } catch (err) {
          console.error("Failed to fetch courses", err);
        } finally {
          setCourseLoading(false);
        }
      };
      fetchCourses();
    }
  }, [formData.roles, formData.department, formData.year, formData.semester]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords do not match");
      setIsLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      setIsLoading(false);
      return;
    }

    if (formData.roles.length === 0) {
      toast.error("Please select at least one role");
      setIsLoading(false);
      return;
    }

    if (formData.roles.includes("examiner")) {
      if (!formData.year) {
        toast.error("Please select a year");
        setIsLoading(false);
        return;
      }
      if (!formData.semester) {
        toast.error("Please select a semester");
        setIsLoading(false);
        return;
      }
      if (formData.courses.length === 0) {
        toast.error("Please select at least one course");
        setIsLoading(false);
        return;
      }
    }

    try {
      await axios.post(`${API_URL}/register`, {
        name: formData.fullName,
        email: formData.email,
        password: formData.password,
        roles: formData.roles,
        department: formData.department,
        isVerified: false,
        ...(formData.roles.includes("examiner") && {
          year: formData.year,
          semester: formData.semester,
          courses: formData.courses,
        }),
      });

      toast.success("Registration successful! Please check your email for OTP.");
      navigate(`/verify-otp?email=${encodeURIComponent(formData.email)}`);
    } catch (err: any) {
      toast.error(
        err.response?.data?.message || "Registration failed"
      );
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-slide-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-secondary mb-4 shadow-glow">
            <GraduationCap className="w-8 h-8 text-secondary-foreground" />
          </div>
          <h1 className="text-3xl font-bold text-primary-foreground mb-2">
            Create Account
          </h1>
          <p className="text-primary-foreground/80">
            Register for Exam Paper Management System
          </p>
        </div>

        <Card className="shadow-lg border-0">
          <CardHeader>
            <CardTitle className="text-2xl text-center">
              Register
            </CardTitle>
            <CardDescription className="text-center">
              Fill in your details to create an account
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Full Name */}
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="fullName"
                    className="pl-10"
                    value={formData.fullName}
                    onChange={(e) =>
                      setFormData({ ...formData, fullName: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    className="pl-10"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder="Password"
                        value={formData.password}
                        onChange={(e) =>
                          setFormData({ ...formData, password: e.target.value })
                        }
                        className="pl-10 pr-10"
                        required
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <Label>Confirm</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Confirm Password"
                        value={formData.confirmPassword}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            confirmPassword: e.target.value,
                          })
                        }
                        className="pl-10 pr-10"
                        required
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

              {/* Roles */}
              <div className="space-y-2">
                <Label>Roles (Select all that apply)</Label>
                <div className="grid grid-cols-2 gap-2">
                  {ROLES.map((role) => (
                    <label 
                      key={role.value} 
                      className={`flex items-center gap-2 border rounded-md p-2 cursor-pointer transition-all hover:border-primary/50 ${
                        formData.roles.includes(role.value) ? "bg-primary/5 border-primary" : "bg-card"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={formData.roles.includes(role.value)}
                        onChange={(e) => {
                          const newRoles = e.target.checked
                            ? [...formData.roles, role.value]
                            : formData.roles.filter((r) => r !== role.value);
                          setFormData({ ...formData, roles: newRoles });
                        }}
                        className="w-4 h-4 rounded text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium">{role.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Department */}
              <div>
                <Label>Department</Label>
                <Select
                  value={formData.department}
                  onValueChange={(value: Department) =>
                    setFormData({ ...formData, department: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {dept}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Examiner-specific fields */}
              {formData.roles.includes("examiner") && (
                <>
                  {/* Year */}
                  <div>
                    <Label>Year</Label>
                    <Select
                      value={formData.year}
                      onValueChange={(value) =>
                        setFormData({ ...formData, year: value, semester: "", courses: [] })
                      }
                      disabled={courseLoading || years.length === 0}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={courseLoading ? "Loading..." : "Select year"} />
                      </SelectTrigger>
                      <SelectContent>
                        {years.map((year) => (
                          <SelectItem key={year} value={year}>
                            {year}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Semester */}
                  {formData.year && (
                    <div>
                      <Label>Semester</Label>
                      <Select
                        value={formData.semester}
                        onValueChange={(value) =>
                          setFormData({ ...formData, semester: value, courses: [] })
                        }
                        disabled={courseLoading || semesters.length === 0}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={courseLoading ? "Loading..." : "Select semester"} />
                        </SelectTrigger>
                        <SelectContent>
                          {semesters.map((sem) => (
                            <SelectItem key={sem} value={sem}>
                              {sem}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {/* Courses */}
                  {formData.semester && (
                    <div>
                      <Label>Courses (Select at least one)</Label>
                      <div className="border rounded-lg p-3 space-y-2 bg-slate-50 max-h-48 overflow-y-auto">
                        {courseLoading ? (
                          <p className="text-sm text-muted-foreground">Loading courses...</p>
                        ) : courses.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No courses available for this selection</p>
                        ) : (
                          courses.map((course) => (
                            <label key={course} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={formData.courses.includes(course)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFormData({
                                      ...formData,
                                      courses: [...formData.courses, course],
                                    });
                                  } else {
                                    setFormData({
                                      ...formData,
                                      courses: formData.courses.filter((c) => c !== course),
                                    });
                                  }
                                }}
                                className="w-4 h-4"
                              />
                              <span className="text-sm">{course}</span>
                            </label>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? "Creating account..." : "Create Account"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>

            </form>

            <p className="text-center text-sm mt-6">
              Already have an account?{" "}
              <Link to="/login" className="text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Register;
