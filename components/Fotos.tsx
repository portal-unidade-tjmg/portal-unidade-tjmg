"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { decidirFoto, enviarFoto } from "@/app/(portal)/fotos/acao";

export type FotoView = { id: string; url: string; legenda: string; por: string; em: string };

/** Reduz a foto no navegador (lado maior até 1600 px, JPEG) antes de enviar. */
async function reduzir(arq: File): Promise<{ base64: string; tipo: string; previa: string }> {
  const bmp = await createImageBitmap(arq);
  const max = 1600;
  const esc = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * esc);
  c.height = Math.round(bmp.height * esc);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  let q = 0.85;
  let url = c.toDataURL("image/jpeg", q);
  while (url.length > 1_300_000 && q > 0.45) {
    q -= 0.1;
    url = c.toDataURL("image/jpeg", q);
  }
  return { base64: url.split(",")[1], tipo: "image/jpeg", previa: url };
}

export function EnviarFoto({ publicaDireto }: { publicaDireto: boolean }) {
  const [previa, setPrevia] = useState("");
  const [dados, setDados] = useState<{ base64: string; tipo: string } | null>(null);
  const [legenda, setLegenda] = useState("");
  const [msg, setMsg] = useState<{ ok?: boolean; erro?: string; situacao?: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function escolher(f?: File) {
    setMsg(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg({ erro: "Escolha um arquivo de imagem." });
    try {
      const r = await reduzir(f);
      setPrevia(r.previa);
      setDados({ base64: r.base64, tipo: r.tipo });
    } catch {
      setMsg({ erro: "Não foi possível ler esta imagem. Tente outra (JPG ou PNG)." });
    }
  }

  function enviar() {
    if (!dados) return setMsg({ erro: "Escolha uma foto primeiro." });
    iniciar(async () => {
      const r = await enviarFoto({ ...dados, legenda });
      setMsg(r);
      if (r.ok) {
        setPrevia("");
        setDados(null);
        setLegenda("");
        if (input.current) input.current.value = "";
        router.refresh();
      }
    });
  }

  return (
    <div className="foto-envio">
      <label className={`foto-alvo${previa ? " cheia" : ""}`}>
        {previa ? <img src={previa} alt="Prévia da foto escolhida" /> : <span>Toque para escolher uma foto<br /><small>JPG ou PNG. A foto é reduzida antes de enviar.</small></span>}
        <input ref={input} type="file" accept="image/*" onChange={(e) => escolher(e.target.files?.[0])} />
      </label>
      <div className="foto-campos">
        <label>
          <span>Legenda <span className="muted">(opcional)</span></span>
          <input className="ent" maxLength={140} value={legenda} onChange={(e) => setLegenda(e.target.value)} placeholder="Ex.: Fachada do fórum ao entardecer" />
        </label>
        <p className="muted foto-regra">
          Só fotos da comarca, do fórum e da equipe em momentos institucionais. Não envie fotos de partes, processos ou documentos.
          {publicaDireto ? " Sua foto entra no quadro na hora." : " A foto aparece no quadro depois da aprovação do juiz."}
        </p>
        <button type="button" className="btn btn-principal" disabled={enviando || !dados} onClick={enviar}>
          {enviando ? "Enviando…" : "Enviar foto"}
        </button>
        {msg?.erro && <p className="prep-erro" role="alert">{msg.erro}</p>}
        {msg?.ok && (
          <p className="prep-ok" role="status">
            {msg.situacao === "publicada" ? "Foto publicada no quadro." : "Foto enviada. Ela aparece no quadro depois da aprovação."}
          </p>
        )}
      </div>
    </div>
  );
}

export function DecisaoFoto({ id, pendente }: { id: string; pendente: boolean }) {
  const [enviando, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const router = useRouter();
  const fazer = (op: "aprovar" | "recusar" | "remover") =>
    iniciar(async () => {
      const r = await decidirFoto(id, op);
      if (r.erro) setErro(r.erro);
      else router.refresh();
    });
  return (
    <div className="foto-decisao">
      {pendente ? (
        <>
          <button type="button" className="btn btn-principal btn-p" disabled={enviando} onClick={() => fazer("aprovar")}>Publicar</button>
          <button type="button" className="btn-texto perigo" disabled={enviando} onClick={() => fazer("recusar")}>Recusar</button>
        </>
      ) : (
        <button type="button" className="btn-texto perigo" disabled={enviando} onClick={() => fazer("remover")}>Tirar do quadro</button>
      )}
      {erro && <span className="prep-erro">{erro}</span>}
    </div>
  );
}
