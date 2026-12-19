"""Local settings never read the Supabase settings, and the built app won't start without them (concern 19)."""

import pytest

from backend.settings import SUPABASE_SETTINGS, local_settings, supabase_settings


@pytest.fixture
def no_settings(monkeypatch, tmp_path):
    """None of the three settings, in a folder with no settings file. Whatever a test loads is removed afterwards."""
    for name in SUPABASE_SETTINGS:
        monkeypatch.setenv(name, "")
        monkeypatch.delenv(name)
    monkeypatch.chdir(tmp_path)
    return tmp_path


def test_local_settings_ignore_the_supabase_settings(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:secret@db.supabase.example/postgres")
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "local.db"))
    settings = local_settings()
    assert settings.is_local
    assert settings.database_url == f"sqlite:///{tmp_path / 'local.db'}"
    assert settings.supabase_url is None and settings.publishable_key is None
    assert settings.local_key_path == tmp_path / "local-signing-key.pem"


def test_local_settings_default_to_the_local_file(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    assert local_settings().database_url == "sqlite:///data/accountable.db"


def test_supabase_settings_name_every_missing_setting(no_settings):
    with pytest.raises(SystemExit) as exit:
        supabase_settings()
    assert "DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY" in str(exit.value)


def test_supabase_settings_name_only_the_missing_ones(no_settings, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:secret@db.supabase.example/postgres")
    monkeypatch.setenv("SUPABASE_URL", "   ")
    with pytest.raises(SystemExit) as exit:
        supabase_settings()
    message = str(exit.value)
    assert "SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY" in message
    assert "DATABASE_URL" not in message


def test_supabase_settings_come_from_the_file_and_real_variables_win(no_settings, monkeypatch):
    settings_file = no_settings / "settings.env"
    settings_file.write_text(
        "DATABASE_URL=postgresql://from-file@db.supabase.example/postgres\n"
        "SUPABASE_URL=https://from-file.supabase.example/\n"
        "SUPABASE_PUBLISHABLE_KEY=sb_publishable_from_file\n"
    )
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_from_render")
    settings = supabase_settings(settings_file)
    assert not settings.is_local
    assert settings.database_url == "postgresql://from-file@db.supabase.example/postgres"
    assert settings.supabase_url == "https://from-file.supabase.example"
    assert settings.publishable_key == "sb_publishable_from_render"
