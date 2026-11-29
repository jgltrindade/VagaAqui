namespace VagaAqui.Domain.Enums;

/// <summary>Tipos de contratação. Todas as vagas são presenciais (não há modalidade remota ou híbrida).</summary>
public enum ContractType
{
    /// <summary>CLT.</summary>
    Clt = 1,
    /// <summary>Pessoa jurídica.</summary>
    Pj = 2,
    /// <summary>Estágio.</summary>
    Internship = 3,
    /// <summary>Jovem aprendiz.</summary>
    Apprentice = 4,
    /// <summary>Temporário.</summary>
    Temporary = 5,
    /// <summary>Autônomo.</summary>
    SelfEmployed = 6,
}
