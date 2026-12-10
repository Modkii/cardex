"""Monta o vídeo de pitch do Cardex (roteiro.md): narração sintética do Windows,
a tela do iPhone à esquerda e o título e a frase à direita. Uso: python montar.py"""
import os, shutil, subprocess, sys, textwrap, wave

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
OBRA = os.path.join(AQUI, "obra")  # arquivos intermediários (fora do git)
GRAVACOES = {
    "A": r"C:\Users\Usuario\Downloads\ScreenRecording_12-09-2026 22-25-05_1.mp4",
    "B": r"C:\Users\Usuario\Downloads\ScreenRecording_12-09-2026 22-27-51_1.mp4",
}
LOGO = os.path.join(RAIZ, "logo", "logo-1600x1000.png")
SAIDA = os.path.join(AQUI, "cardex-pitch.mp4")

# (título, fonte, início, fim, narração); fonte None = a logo.
CENAS = [
    ("CARDEX", None, 0, 0, "Este é o Cardex, uma Pokédex de carros para quem faz car spotting."),
    ("MOSTRUÁRIO", "A", 2, 9, "Na tela inicial, os carros do catálogo aparecem desenhados em pontos, e o contador mostra quantos dos 1.643 você já encontrou."),
    ("CAPTURAR", "B", 0, 9, "Viu um carro na rua? Tire uma foto, procure o modelo no catálogo e registre."),
    ("O CARD", "B", 9, 16, "O carro vira um card, com ficha técnica, curiosidade e uma tinta de pontos na cor da raridade. Cada captura dá XP."),
    ("SHOWROOM", "B", 18, 28, "As suas capturas vão para o showroom, e você escolhe qual delas aparece no mostruário."),
    ("RARIDADES", "B", 28, 32, "São seis raridades, de Comum a Mítico. Só elas têm cor: o resto do app é preto e branco."),
    ("61 MARCAS", "A", 10, 26, "Na aba Coleção, o progresso aparece por marca. São 61 marcas, de Abarth a Rimac."),
    ("POR MARCA", "B", 42, 48, "Dentro de cada marca, o que você ainda não viu fica escondido."),
    ("COLEÇÕES", "A", 45, 50, "E há 17 coleções, como os carros de cada década."),
    ("BUSCA", "A", 52, 63, "A busca encontra qualquer carro pelo nome, sem se preocupar com acentos."),
    ("PERFIL", "B", 52, 56, "No perfil, você acompanha o seu nível, o total de capturas e o carro mais raro que já viu."),
    ("TEMA CLARO", "A", 83, 89, "E o app também tem um tema claro."),
    ("CARDEX", None, 0, 0, "Cardex. Feito em React Native, com Expo e Supabase."),
]
LEAD, TAIL, FADE = 0.35, 0.7, 0.3
# O nome e o e-mail do perfil ficam borrados (a faixa cobre o perfil antes e depois de rolar); a barra de status da gravação é cortada.
ESCONDE_EMAIL = {"PERFIL"}
CORTE_TOPO = 200


def ffmpeg():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def falar(texto, wav):
    ps = (
        "Add-Type -AssemblyName System.Speech;"
        "$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;"
        "$s.SelectVoice('Microsoft Maria Desktop');$s.Rate=0;"
        f"$s.SetOutputToWaveFile('{wav}');"
        f"$s.Speak([IO.File]::ReadAllText('{wav}.txt'));$s.Dispose()"
    )
    with open(wav + ".txt", "w", encoding="utf-8") as f:
        f.write(texto)
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True)
    with wave.open(wav) as w:
        return w.getnframes() / w.getframerate()


def escrever(nome, texto):
    with open(os.path.join(OBRA, nome), "w", encoding="utf-8", newline=chr(10)) as f:
        f.write(texto)
    return nome


def cena(i, titulo, fonte, ini, fim, frase, ff):
    wav = os.path.join(OBRA, f"voz{i}.wav")
    d = LEAD + falar(frase, wav) + TAIL
    rotulo = escrever(f"rot{i}.txt", f"{i + 1:02d} / {len(CENAS)}")
    tit = escrever(f"tit{i}.txt", titulo)
    texto = escrever(f"fra{i}.txt", "\n".join(textwrap.wrap(frase, 34)))
    saida = os.path.join(OBRA, f"cena{i:02d}.mp4")
    fade = f"fade=in:st=0:d={FADE},fade=out:st={d - FADE:.2f}:d={FADE}"
    voz = f"[1:a]adelay={int(LEAD * 1000)}:all=1,apad,atrim=0:{d:.2f}[a]"
    if fonte is None:
        entrada = ["-loop", "1", "-t", f"{d:.2f}", "-i", LOGO]
        video = (
            "[0:v]scale=1100:-1,pad=1920:1080:(ow-iw)/2:40:black,"
            f"drawtext=fontfile=mono-bold.ttf:textfile={tit}:fontsize=64:fontcolor=white:x=(w-tw)/2:y=780,"
            f"drawtext=fontfile=texto.ttf:textfile={escrever(f'fl{i}.txt', frase)}:fontsize=36:fontcolor=0xBBBBBB:x=(w-tw)/2:y=890,"
        )
    else:
        janela = fim - ini
        entrada = ["-ss", str(ini), "-t", f"{min(d, janela):.2f}", "-i", GRAVACOES[fonte]]
        congela = max(0.0, d - janela)
        video = (
            ("[0:v]split[s][b];[b]crop=700:220:30:530,boxblur=20[bb];[s][bb]overlay=30:530," if titulo in ESCONDE_EMAIL else "[0:v]")
            + f"crop=iw:ih-{CORTE_TOPO}:0:{CORTE_TOPO},fps=30,scale=-2:980,tpad=stop_mode=clone:stop_duration={congela:.2f},"
            "pad=1920:1080:300:50:black,"
            "drawbox=x=299:y=49:w=iw*0+454:h=982:color=0x333333:t=1,"
            f"drawtext=fontfile=mono.ttf:textfile={rotulo}:fontsize=26:fontcolor=0x888888:x=920:y=300,"
            f"drawtext=fontfile=mono-bold.ttf:textfile={tit}:fontsize=76:fontcolor=white:x=920:y=350,"
            f"drawtext=fontfile=texto.ttf:textfile={texto}:fontsize=42:fontcolor=0xDDDDDD:line_spacing=14:x=920:y=470,"
        )
    filtro = video + f"{fade},format=yuv420p[v];" + voz
    subprocess.run(
        [ff, "-v", "error", "-y", *entrada, "-i", wav, "-filter_complex", filtro, "-map", "[v]", "-map", "[a]",
         "-t", f"{d:.2f}", "-r", "30", "-c:v", "libx264", "-crf", "20", "-preset", "medium",
         "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", saida],
        check=True, cwd=OBRA,
    )
    return saida, d


def main():
    ff = ffmpeg()
    os.makedirs(OBRA, exist_ok=True)
    fontes = RAIZ + "/node_modules/@expo-google-fonts/jetbrains-mono/"
    shutil.copy(fontes + "700Bold/JetBrainsMono_700Bold.ttf", os.path.join(OBRA, "mono-bold.ttf"))
    shutil.copy(fontes + "400Regular/JetBrainsMono_400Regular.ttf", os.path.join(OBRA, "mono.ttf"))
    shutil.copy(r"C:\Windows\Fonts\segoeui.ttf", os.path.join(OBRA, "texto.ttf"))
    total, lista = 0.0, []
    for i, c in enumerate(CENAS):
        arq, d = cena(i, *c, ff)
        total += d
        lista.append(f"file '{os.path.basename(arq)}'")
        print(f"cena {i + 1:2d}: {d:5.1f} s  {c[0]}", flush=True)
    escrever("lista.txt", "\n".join(lista))
    subprocess.run([ff, "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", "lista.txt", "-c", "copy",
                    "-movflags", "+faststart", SAIDA], check=True, cwd=OBRA)
    print(f"pronto: {SAIDA} ({total:.0f} s)")


if __name__ == "__main__":
    main()
