import { useState, useEffect } from "react";
import { Calendar, Clock, CheckCircle, XCircle, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type ShiftType = "diurno" | "vespertino_noturno" | "integral";

interface ShiftOption {
  id: ShiftType;
  title: string;
  time: string;
  duration: string;
}

const shiftOptions: ShiftOption[] = [
  {
    id: "diurno",
    title: "Dia de Lazer",
    time: "09:00 às 18:00",
    duration: "9 horas"
  },
  {
    id: "vespertino_noturno",
    title: "Festas e Eventos Noturno",
    time: "10:00 às 22:00",
    duration: "12 horas"
  },
  {
    id: "integral",
    title: "Estadia e Finais de Semana",
    time: "Entrada às 14:00, saída às 14:00 do último dia",
    duration: "Período completo"
  }
];

const Disponibilidade = () => {
  const [date, setDate] = useState("");
  const [shift, setShift] = useState<ShiftType>("diurno");
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<{
    available: boolean;
    reason?: string;
  } | null>(null);

  // Subscribe to realtime changes to refresh availability automatically
  useEffect(() => {
    const channel = supabase
      .channel('availability-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings'
        },
        (payload) => {
          console.log('Booking changed:', payload);
          // If we're showing a result and have a date/shift selected, refresh it
          if (result && date && shift) {
            handleCheckAvailability();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [date, shift, result]);

  const handleCheckAvailability = async () => {
    if (!date) {
      toast.error("Por favor, selecione uma data");
      return;
    }

    setIsChecking(true);
    setResult(null);

    try {
      console.log("Verificando disponibilidade:", { date, shift });
      
      // Check if the date is already booked or blocked (any type blocks the whole day)
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("booking_date", date)
        .maybeSingle();

      console.log("Resultado da consulta:", data);

      if (error) throw error;

      if (data) {
        // Day is taken (either blocked or booked)
        setResult({
          available: false,
          reason: data.blocked 
            ? "Este dia está temporariamente indisponível" 
            : "Este dia já está reservado"
        });
      } else {
        // Day is available
        setResult({
          available: true
        });
      }
    } catch (error) {
      console.error("Error checking availability:", error);
      toast.error("Erro ao verificar disponibilidade");
    } finally {
      setIsChecking(false);
    }
  };


  return (
    <div className="min-h-screen" style={{ background: "var(--gradient-primary)" }}>
      <div className="container mx-auto px-4 py-16">
        <div className="mb-8 text-center text-white">
          <div className="mb-4 flex justify-center">
            <div className="rounded-full bg-white/20 p-4 backdrop-blur-sm">
              <Calendar className="h-12 w-12" />
            </div>
          </div>
          <h1 className="mb-4 text-4xl font-bold">Consulta de Disponibilidade - Sítio Shalom</h1>
          <p className="text-lg text-white/90">
            Verifique a disponibilidade do espaço para a data e horário desejados
          </p>
          <p className="mt-2 text-sm text-white/70">
            Para realizar reservas, entre em contato com a administração
          </p>
          <Button
            variant="outline"
            className="mt-4 bg-white/10 text-white border-white/30 hover:bg-white/20"
            onClick={() => window.open('https://photos.app.goo.gl/adXZLYYSfYvcNvq77', '_blank')}
          >
            <MapPin className="h-4 w-4 mr-2" />
            Ver Localização
          </Button>
        </div>

        <Card className="mx-auto max-w-3xl p-6 shadow-2xl md:p-8">
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="date" className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-primary" />
                Selecione a Data
              </Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={new Date().toISOString().split("T")[0]}
                className="text-base"
              />
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-primary" />
                Selecione o Tipo de Reserva
              </Label>
              <RadioGroup value={shift} onValueChange={(value) => setShift(value as ShiftType)}>
                <div className="space-y-3">
                  {shiftOptions.map((option) => (
                    <Card key={option.id} className="transition-colors hover:border-primary">
                      <label
                        htmlFor={option.id}
                        className="flex cursor-pointer items-start gap-4 p-4"
                      >
                        <RadioGroupItem value={option.id} id={option.id} className="mt-1" />
                        <div className="flex-1">
                          <div className="font-semibold text-foreground">{option.title}</div>
                          <div className="text-sm text-muted-foreground">{option.time}</div>
                          <div className="mt-1 text-sm font-medium text-primary">
                            {option.duration}
                          </div>
                        </div>
                      </label>
                    </Card>
                  ))}
                </div>
              </RadioGroup>
            </div>

            <Button
              onClick={handleCheckAvailability}
              disabled={isChecking}
              className="w-full bg-primary py-6 text-lg font-semibold hover:bg-primary/90"
              size="lg"
            >
              {isChecking ? "Verificando..." : "Verificar Disponibilidade"}
            </Button>

            {result && (
              <Card
                className={`animate-in fade-in-50 border-2 p-6 ${
                  result.available
                    ? "border-success bg-success/5"
                    : "border-destructive bg-destructive/5"
                }`}
              >
                <div className="flex items-start gap-4">
                  {result.available ? (
                    <CheckCircle className="h-8 w-8 flex-shrink-0 text-success" />
                  ) : (
                    <XCircle className="h-8 w-8 flex-shrink-0 text-destructive" />
                  )}
                  <div className="flex-1">
                    <h3
                      className={`mb-2 text-xl font-bold ${
                        result.available ? "text-success" : "text-destructive"
                      }`}
                    >
                      {result.available ? "Data Disponível!" : "Data Indisponível"}
                    </h3>
                    <p className="text-foreground">
                      {result.available
                        ? "O horário selecionado está disponível! Entre em contato para realizar a reserva."
                        : result.reason}
                    </p>
                    <div className="mt-4">
                      <Button
                        variant={result.available ? "default" : "outline"}
                        onClick={() => {
                          if (result.available && date && shift) {
                            // Format date to dd/mm/yyyy
                            const [year, month, day] = date.split('-');
                            const formattedDate = `${day}/${month}/${year}`;
                            
                            // Get shift name
                            const selectedShift = shiftOptions.find(opt => opt.id === shift);
                            const shiftName = selectedShift?.title || shift;
                            
                            // Create WhatsApp link with dynamic message
                            const message = `Olá! Gostaria de realizar uma reserva para o dia ${formattedDate} - ${shiftName}`;
                            const whatsappUrl = `https://wa.me/5571991146745?text=${encodeURIComponent(message)}`;
                            
                            window.open(whatsappUrl, '_blank');
                          } else {
                            setResult(null);
                            setDate("");
                          }
                        }}
                      >
                        {result.available ? "Entrar em Contato" : "Escolher Nova Data"}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </Card>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              title: "Consulta em Tempo Real",
              description: "Verifique a disponibilidade instantaneamente, 24 horas por dia"
            },
            {
              title: "Turnos Flexíveis",
              description: "Oferecemos opções de turnos diurno, vespertino/noturno e integral"
            },
            {
              title: "Fácil de Usar",
              description: "Interface simples e intuitiva para consultar disponibilidade rapidamente"
            }
          ].map((feature, index) => (
            <Card key={index} className="bg-white/95 p-6 text-center backdrop-blur-sm">
              <h3 className="mb-2 font-semibold text-foreground">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Disponibilidade;
