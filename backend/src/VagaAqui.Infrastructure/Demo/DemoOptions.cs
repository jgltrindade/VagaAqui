namespace VagaAqui.Infrastructure.Demo;

/// <summary>
/// Ambiente público de demonstração (por exemplo, para recrutadores testarem o sistema): dados fictícios
/// criados na inicialização e restaurados diariamente, contas de exemplo exibidas na tela de login.
/// </summary>
public sealed class DemoOptions
{
    public const string SectionName = "Demo";

    public bool Enabled { get; set; }

    /// <summary>Hora de Brasília (0 a 23) da restauração diária dos dados. <c>null</c> desativa a restauração.</summary>
    public int? ResetHour { get; set; } = 4;
}
