import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Lock, Unlock, LogOut, Loader2, Trash2, Shield } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type ShiftType = "diurno" | "vespertino_noturno" | "integral";

interface ShiftOption {
  value: ShiftType;
  label: string;
  time: string;
  duration: string;
}

const shiftOptions: ShiftOption[] = [
  {
    value: "diurno",
    label: "Dia de Lazer",
    time: "09:00 - 18:00",
    duration: "9 horas",
  },
  {
    value: "vespertino_noturno",
    label: "Festas e Eventos Noturno",
    time: "10:00 - 22:00",
    duration: "12 horas",
  },
  {
    value: "integral",
    label: "Estadia e Finais de Semana",
    time: "Entrada 14h, saída 14h",
    duration: "Período completo",
  },
];

interface Booking {
  id: string;
  booking_date: string;
  shift: ShiftType;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  reason: string | null;
  status: string;
  blocked: boolean;
  created_at: string;
}

const AdminPainel = () => {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [blockDate, setBlockDate] = useState("");
  const [blockShift, setBlockShift] = useState<ShiftType>("diurno");
  const [blockLoading, setBlockLoading] = useState(false);
  const [isSlotBlocked, setIsSlotBlocked] = useState(false);
  const [checkingSlot, setCheckingSlot] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    checkAdminAccess();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadBookings();

      // Subscribe to realtime changes
      const channel = supabase
        .channel('admin-bookings-changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'bookings'
          },
          (payload) => {
            console.log('Booking changed via realtime:', payload.eventType);
            setTimeout(() => loadBookings(), 100);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [isAdmin]);

  useEffect(() => {
    if (blockDate && bookings.length >= 0) {
      checkSlotStatus();
    } else {
      setIsSlotBlocked(false);
    }
  }, [blockDate, bookings]);

  const checkAdminAccess = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      
      // Verify admin role in database
      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id)
        .eq('role', 'admin')
        .maybeSingle();
      
      setIsAdmin(!!roles);
    } catch (error) {
      console.error("Erro ao verificar acesso:", error);
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });

      if (error) throw error;

      // Verify admin role in database
      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', data.user.id)
        .eq('role', 'admin')
        .maybeSingle();
      
      if (roles) {
        setIsAdmin(true);
        toast.success("Login realizado com sucesso!");
      } else {
        await supabase.auth.signOut();
        toast.error("Acesso negado. Apenas administradores podem acessar este painel.");
        setIsAdmin(false);
      }
    } catch (error: any) {
      toast.error(error.message || "Erro ao fazer login");
      setIsAdmin(false);
    } finally {
      setLoginLoading(false);
    }
  };

  const loadBookings = async () => {
    try {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .order("booking_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      console.log("Bookings carregados:", data?.length || 0);
      setBookings(data || []);
    } catch (error) {
      console.error("Erro ao carregar agendamentos:", error);
      toast.error("Erro ao carregar agendamentos");
    }
  };

  const checkSlotStatus = async () => {
    if (!blockDate) return;
    
    setCheckingSlot(true);
    try {
      // Check if any booking exists for this date (whole day)
      const { data } = await supabase
        .from("bookings")
        .select("*")
        .eq("booking_date", blockDate)
        .maybeSingle();

      console.log("Verificando slot:", { blockDate, data });
      setIsSlotBlocked(!!data);
    } catch (error) {
      console.error("Erro ao verificar status:", error);
    } finally {
      setCheckingSlot(false);
    }
  };

  const handleBlockSlot = async () => {
    if (!blockDate) {
      toast.error("Selecione uma data");
      return;
    }

    console.log("handleBlockSlot chamado:", { blockDate, blockShift, isSlotBlocked });

    setBlockLoading(true);
    try {
      // Check if any booking exists for this date (whole day)
      const { data: existing } = await supabase
        .from("bookings")
        .select("*")
        .eq("booking_date", blockDate)
        .maybeSingle();

      console.log("Slot existente encontrado:", existing);

      if (existing) {
        // If exists, delete it (unblock/release)
        const { error } = await supabase
          .from("bookings")
          .delete()
          .eq("id", existing.id);

        if (error) throw error;
        
        console.log("Slot deletado, recarregando...");
        await loadBookings();
        toast.success("Horário liberado com sucesso!");
        setBlockDate("");
      } else {
        // If doesn't exist, create blocked slot
        const { error } = await supabase
          .from("bookings")
          .insert({
            booking_date: blockDate,
            shift: blockShift,
            blocked: true,
            status: "blocked",
          });

        if (error) throw error;
        
        console.log("Slot bloqueado, recarregando...");
        await loadBookings();
        toast.success("Horário bloqueado com sucesso!");
        setBlockDate("");
      }
    } catch (error: any) {
      console.error("Erro ao processar:", error);
      toast.error(error.message || "Erro ao processar");
    } finally {
      setBlockLoading(false);
    }
  };

  const handleDeleteBooking = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir este agendamento?")) return;

    try {
      const { error } = await supabase
        .from("bookings")
        .delete()
        .eq("id", id);

      if (error) throw error;
      
      console.log("Agendamento deletado, recarregando lista...");
      await loadBookings();
      toast.success("Agendamento excluído!");
    } catch (error: any) {
      console.error("Erro ao excluir:", error);
      toast.error("Erro ao excluir agendamento");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
    toast.success("Logout realizado");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/10">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/10 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <div className="flex justify-center mb-4">
              <div className="rounded-full bg-primary/10 p-4">
                <Shield className="h-12 w-12 text-primary" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold text-center">
              Painel Administrativo
            </CardTitle>
            <CardDescription className="text-center">
              Área restrita - Faça login para continuar
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  placeholder="seu-email@example.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  disabled={loginLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Senha</Label>
                <Input
                  id="login-password"
                  type="password"
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  disabled={loginLoading}
                  minLength={6}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loginLoading}>
                {loginLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <>
                    <Shield className="mr-2 h-4 w-4" />
                    Entrar no Painel
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  const confirmedBookings = bookings.filter((b) => !b.blocked && b.status === "confirmed");
  const blockedSlots = bookings.filter((b) => b.blocked || b.status === "blocked");

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/10">
      <div className="container mx-auto p-4 md:p-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">
              Painel Administrativo
            </h1>
            <p className="text-muted-foreground">Gerencie agendamentos e disponibilidade do espaço</p>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Sair
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Gerenciar Disponibilidade */}
          <Card>
            <CardHeader>
              <CardTitle>Gerenciar Disponibilidade</CardTitle>
              <CardDescription>
                Bloqueie ou libere horários específicos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="block-date">Data</Label>
                  <Input
                    id="block-date"
                    type="date"
                    value={blockDate}
                    onChange={(e) => setBlockDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tipo de Reserva</Label>
                  <RadioGroup value={blockShift} onValueChange={(v) => setBlockShift(v as ShiftType)}>
                    {shiftOptions.map((option) => (
                      <div key={option.value} className="flex items-center space-x-2">
                        <RadioGroupItem value={option.value} id={`block-${option.value}`} />
                        <Label htmlFor={`block-${option.value}`} className="font-normal">
                          {option.label} ({option.time})
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              </div>
              <Button 
                onClick={handleBlockSlot} 
                disabled={blockLoading || checkingSlot || !blockDate} 
                className="w-full"
                variant={isSlotBlocked ? "outline" : "default"}
              >
                {blockLoading || checkingSlot ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processando...
                  </>
                ) : isSlotBlocked ? (
                  <>
                    <Unlock className="mr-2 h-4 w-4" />
                    Desbloquear Horário
                  </>
                ) : (
                  <>
                    <Lock className="mr-2 h-4 w-4" />
                    Bloquear Horário
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Horários Bloqueados */}
          <Card>
            <CardHeader>
              <CardTitle>Horários Bloqueados</CardTitle>
              <CardDescription>
                Total de {blockedSlots.length} horário(s) bloqueado(s)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {blockedSlots.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground">
                          Nenhum horário bloqueado
                        </TableCell>
                      </TableRow>
                    ) : (
                      blockedSlots.map((slot) => (
                        <TableRow key={slot.id}>
                           <TableCell>
                            {format(new Date(slot.booking_date + 'T00:00:00'), "dd/MM/yyyy", {
                              locale: ptBR,
                            })}
                          </TableCell>
                          <TableCell>
                            {shiftOptions.find((s) => s.value === slot.shift)?.label}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteBooking(slot.id)}
                            >
                              <Unlock className="mr-2 h-4 w-4" />
                              Liberar
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Agendamentos Confirmados */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Agendamentos Confirmados</CardTitle>
            <CardDescription>
              Total de {confirmedBookings.length} agendamento(s)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Contato</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {confirmedBookings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        Nenhum agendamento confirmado
                      </TableCell>
                    </TableRow>
                  ) : (
                    confirmedBookings.map((booking) => (
                      <TableRow key={booking.id}>
                         <TableCell>
                           {format(new Date(booking.booking_date + 'T00:00:00'), "dd/MM/yyyy", {
                             locale: ptBR,
                           })}
                         </TableCell>
                        <TableCell>
                          {shiftOptions.find((s) => s.value === booking.shift)?.label}
                        </TableCell>
                        <TableCell>{booking.customer_name || "-"}</TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {booking.customer_email && <div>{booking.customer_email}</div>}
                            {booking.customer_phone && <div>{booking.customer_phone}</div>}
                          </div>
                        </TableCell>
                        <TableCell>{booking.reason || "-"}</TableCell>
                        <TableCell>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteBooking(booking.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminPainel;
