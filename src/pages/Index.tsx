import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Calendar } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center" style={{ background: "var(--gradient-primary)" }}>
      <div className="text-center text-white">
        <div className="mb-6 flex justify-center">
          <div className="rounded-full bg-white/20 p-6 backdrop-blur-sm">
            <Calendar className="h-16 w-16" />
          </div>
        </div>
        <h1 className="mb-4 text-5xl font-bold">Consulta de Disponibilidade - Sítio Shalom</h1>
        <p className="mb-2 text-xl text-white/90">Verifique os horários disponíveis para locação</p>
        <p className="mb-8 text-sm text-white/70">Consulte gratuitamente a disponibilidade do espaço</p>
        <Button
          onClick={() => navigate("/disponibilidade")}
          size="lg"
          className="bg-white px-8 py-6 text-lg font-semibold text-primary hover:bg-white/90 shadow-lg"
        >
          Verificar Disponibilidade
        </Button>
      </div>
    </div>
  );
};

export default Index;
